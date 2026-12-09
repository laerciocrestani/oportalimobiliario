<?php

namespace App\Services;

use App\Enums\BlockLayout;
use App\Enums\BuildingForm;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Block;
use App\Models\Building;
use App\Models\Unit;
use BackedEnum;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Shared row of blocks for Sobrados and Geminados.
 * The caller passes the form of the route. Casa stays on its own service.
 *
 * @see REQ-FORMA-006
 * @see REQ-FORMA-014
 * @see REQ-FORMA-015
 * @see REQ-FORMA-016
 * @see REQ-FORMA-017
 * @see REQ-FORMA-018
 * @see REQ-TIPO-005
 * @see REQ-TIPO-006
 * @see REQ-TIPO-009
 */
class HouseAndLotStructureService
{
    /**
     * @param  list<array<string, mixed>>  $blocks
     * @return array{building_id: string, blocks: list<array<string, mixed>>}
     */
    public function replace(Building $building, array $blocks, BuildingForm $form): array
    {
        $this->assertAccepts($building, $form);

        $existingBlocks = $building->blocks()
            ->with(['units.plot', 'units.house', 'units.reservation'])
            ->get()
            ->keyBy(fn (Block $block): string => (string) $block->id);

        $this->assertPayload($existingBlocks, $blocks);

        DB::transaction(function () use ($building, $existingBlocks, $blocks): void {
            $keptBlocks = [];

            foreach ($blocks as $index => $blockData) {
                $block = $this->upsertBlock($building, $existingBlocks, $blockData, $index);
                $keptBlocks[] = (string) $block->id;
                $this->syncLots($building, $block, $blockData['lots']);
            }

            $existingBlocks
                ->reject(fn (Block $block): bool => in_array((string) $block->id, $keptBlocks, true))
                ->each(function (Block $block): void {
                    $block->units()->delete();
                    $block->delete();
                });
        });

        return $this->present($building->fresh() ?? $building, $form);
    }

    /**
     * @return array{building_id: string, blocks: list<array<string, mixed>>}
     */
    public function present(Building $building, BuildingForm $form): array
    {
        $this->assertAccepts($building, $form);

        $building->load([
            'blocks' => fn ($query) => $query->orderBy('sort_order')->orderBy('name'),
            'blocks.units' => fn ($query) => $query->with(['plot', 'house', 'reservation'])->orderBy('sort_order')->orderBy('grid_column')->orderBy('code'),
        ]);

        return [
            'building_id' => (string) $building->id,
            'blocks' => $building->blocks
                ->map(fn (Block $block): array => $this->presentBlock($block))
                ->values()
                ->all(),
        ];
    }

    private function assertAccepts(Building $building, BuildingForm $form): void
    {
        if (! $form->usesHouseRow() || $building->form !== $form) {
            throw ValidationException::withMessages([
                'form' => $form === BuildingForm::Townhouse
                    ? 'Este cadastro é só de sobrados.'
                    : 'Este cadastro é só de geminados.',
            ]);
        }

        if ($building->towers()->exists()) {
            throw ValidationException::withMessages([
                'form' => 'Sobrados e geminados não têm torre.',
            ]);
        }
    }

    /**
     * @param  Collection<string, Block>  $existingBlocks
     * @param  list<array<string, mixed>>  $blocks
     */
    private function assertPayload(Collection $existingBlocks, array $blocks): void
    {
        $unitCount = 0;
        $seenBlockIds = [];

        foreach ($blocks as $index => $blockData) {
            $layout = BlockLayout::from((string) $blockData['layout']);

            if ($layout !== BlockLayout::Single) {
                throw ValidationException::withMessages([
                    "blocks.{$index}.layout" => 'Sobrados e geminados usam só a fileira.',
                ]);
            }

            $unitCount += is_array($blockData['lots'] ?? null) ? count($blockData['lots']) : 0;
            $blockId = $this->nullableString($blockData['id'] ?? null);

            if ($blockId !== null) {
                if (isset($seenBlockIds[$blockId]) || ! $existingBlocks->has($blockId)) {
                    throw ValidationException::withMessages([
                        "blocks.{$index}.id" => 'A quadra não pertence a este empreendimento.',
                    ]);
                }

                $seenBlockIds[$blockId] = true;
            }

            $this->assertLots($existingBlocks->get($blockId), $blockData, $index);
        }

        if ($unitCount < 2) {
            throw ValidationException::withMessages([
                'blocks' => 'Sobrados e geminados precisam de pelo menos duas unidades.',
            ]);
        }

        foreach ($existingBlocks as $block) {
            if (isset($seenBlockIds[(string) $block->id])) {
                continue;
            }

            if ($block->units->contains(fn (Unit $unit): bool => $this->isLocked($unit))) {
                throw ValidationException::withMessages([
                    'blocks' => "A quadra {$block->name} tem lote em venda ou vendido e não pode ser removida.",
                ]);
            }
        }
    }

    /**
     * @param  array<string, mixed>  $blockData
     */
    private function assertLots(?Block $existing, array $blockData, int $blockIndex): void
    {
        $layout = BlockLayout::from((string) $blockData['layout']);
        $lots = $blockData['lots'];
        $codes = [];
        $seenLotIds = [];
        $existingLots = $existing?->units->keyBy(fn (Unit $unit): string => (string) $unit->id) ?? collect();

        foreach ($lots as $lotIndex => $lotData) {
            if (! is_array($lotData['house'] ?? null)) {
                throw ValidationException::withMessages([
                    "blocks.{$blockIndex}.lots.{$lotIndex}.house" => 'Cada lote precisa da ficha da casa.',
                ]);
            }

            $lotId = $this->nullableString($lotData['id'] ?? null);
            $code = (string) $lotData['code'];

            if (isset($codes[$code])) {
                throw ValidationException::withMessages([
                    "blocks.{$blockIndex}.lots.{$lotIndex}.code" => 'O número do lote precisa ser único na quadra.',
                ]);
            }

            $codes[$code] = true;

            if ($lotId === null) {
                continue;
            }

            $current = $existingLots->get($lotId);

            if ($current === null || isset($seenLotIds[$lotId])) {
                throw ValidationException::withMessages([
                    "blocks.{$blockIndex}.lots.{$lotIndex}.id" => 'O lote não pertence a esta quadra.',
                ]);
            }

            $seenLotIds[$lotId] = true;
            $cell = $this->cell($layout, $lotIndex);

            if (! $this->isLocked($current)) {
                continue;
            }

            if ((int) $current->grid_column !== $cell['grid_column'] || (int) $current->sort_order !== $cell['sort_order']) {
                throw ValidationException::withMessages([
                    "blocks.{$blockIndex}.lots.{$lotIndex}.id" => "O lote {$current->code} está em venda ou vendido e não pode mudar de posição.",
                ]);
            }

            if (! $this->sameLot($current, $lotData)) {
                throw ValidationException::withMessages([
                    "blocks.{$blockIndex}.lots.{$lotIndex}.code" => "O lote {$current->code} está em venda ou vendido e não pode ser alterado.",
                ]);
            }
        }

        foreach ($existingLots as $unit) {
            if ($this->isLocked($unit) && ! isset($seenLotIds[(string) $unit->id])) {
                throw ValidationException::withMessages([
                    "blocks.{$blockIndex}.lots" => "O lote {$unit->code} está em venda ou vendido e não pode ser removido.",
                ]);
            }
        }
    }

    /**
     * @param  Collection<string, Block>  $existingBlocks
     * @param  array<string, mixed>  $blockData
     */
    private function upsertBlock(Building $building, Collection $existingBlocks, array $blockData, int $index): Block
    {
        $attributes = [
            'name' => $blockData['name'],
            'layout' => BlockLayout::from((string) $blockData['layout']),
            'sort_order' => $index,
        ];
        $blockId = $this->nullableString($blockData['id'] ?? null);

        if ($blockId === null) {
            return $building->blocks()->create($attributes);
        }

        $block = $existingBlocks->get($blockId);
        $block->update($attributes);

        return $block;
    }

    /**
     * @param  list<array<string, mixed>>  $lots
     */
    private function syncLots(Building $building, Block $block, array $lots): void
    {
        $existing = $block->units()->with(['plot', 'house'])->get()->keyBy(fn (Unit $unit): string => (string) $unit->id);
        $keptIds = [];

        foreach ($lots as $lotData) {
            $lotId = $this->nullableString($lotData['id'] ?? null);

            if ($lotId !== null) {
                $keptIds[] = $lotId;
            }
        }

        $existing
            ->reject(fn (Unit $unit): bool => in_array((string) $unit->id, $keptIds, true))
            ->each(fn (Unit $unit) => $unit->delete());

        foreach ($lots as $index => $lotData) {
            $cell = $this->cell($block->layout, $index);
            $lotId = $this->nullableString($lotData['id'] ?? null);
            $current = $lotId === null ? null : $existing->get($lotId);
            $status = $lotData['status'] ?? $current?->status->value ?? UnitStatus::Available->value;
            $attributes = [
                'code' => $lotData['code'],
                'grid_column' => $cell['grid_column'],
                'sort_order' => $cell['sort_order'],
                'price' => $lotData['price'] ?? null,
                'price_base' => $lotData['price'] ?? null,
                'area_m2' => $lotData['area_m2'] ?? null,
                'private_area_m2' => $lotData['area_m2'] ?? null,
                'status' => $status,
                'role' => UnitRole::Habitable,
                'floor' => null,
                'floor_id' => null,
                'tower_id' => null,
            ];

            if ($current === null) {
                $unit = $building->units()->create([
                    ...$attributes,
                    'block_id' => $block->id,
                ]);
            } else {
                $current->update($attributes);
                $unit = $current;
            }

            $this->upsertPlot($unit, $lotData);
            $this->upsertHouse($unit, $lotData['house']);
        }
    }

    /**
     * @param  array<string, mixed>  $lotData
     */
    private function upsertPlot(Unit $unit, array $lotData): void
    {
        $plot = [
            'area_m2' => $lotData['area_m2'] ?? null,
            'frontage_m' => $lotData['frontage_m'] ?? null,
            'rear_m' => $lotData['rear_m'] ?? null,
            'left_side_m' => $lotData['left_side_m'] ?? null,
            'right_side_m' => $lotData['right_side_m'] ?? null,
            'corner' => (bool) ($lotData['corner'] ?? false),
        ];

        if ($unit->plot === null) {
            $unit->plot()->create($plot);

            return;
        }

        $unit->plot->update($plot);
    }

    /**
     * @param  array<string, mixed>  $house
     */
    private function upsertHouse(Unit $unit, array $house): void
    {
        $attributes = [
            'built_area_m2' => $house['built_area_m2'] ?? null,
            'bedrooms' => $house['bedrooms'] ?? null,
            'suites' => $house['suites'] ?? null,
            'bathrooms' => $house['bathrooms'] ?? null,
            'powder_rooms' => $house['powder_rooms'] ?? null,
            'balconies' => $house['balconies'] ?? null,
            'parking_spaces' => $house['parking_spaces'],
            'solar_position' => $house['solar_position'] ?? null,
            'sun_period' => $house['sun_period'] ?? null,
            'ceiling_type' => $house['ceiling_type'] ?? null,
            'opening_type' => $house['opening_type'] ?? null,
            'flooring_type' => $house['flooring_type'] ?? null,
        ];

        if ($unit->house === null) {
            $unit->house()->create($attributes);

            return;
        }

        $unit->house->update($attributes);
    }

    /**
     * @return array{grid_column: int, sort_order: int}
     */
    private function cell(BlockLayout $layout, int $index): array
    {
        if ($layout === BlockLayout::Single) {
            return ['grid_column' => 1, 'sort_order' => $index];
        }

        return [
            'grid_column' => ($index % 2) + 1,
            'sort_order' => intdiv($index, 2),
        ];
    }

    private function isLocked(Unit $unit): bool
    {
        return $unit->status === UnitStatus::Sold || $unit->reservation !== null;
    }

    /**
     * @param  array<string, mixed>  $lotData
     */
    private function sameLot(Unit $unit, array $lotData): bool
    {
        $status = $lotData['status'] ?? $unit->status->value;
        $plot = $unit->plot;

        return (string) $lotData['code'] === $unit->code
            && $status === $unit->status->value
            && $this->sameDecimal($lotData['price'] ?? null, $unit->price)
            && $this->sameDecimal($lotData['area_m2'] ?? null, $plot?->area_m2)
            && $this->sameDecimal($lotData['frontage_m'] ?? null, $plot?->frontage_m)
            && $this->sameDecimal($lotData['rear_m'] ?? null, $plot?->rear_m)
            && $this->sameDecimal($lotData['left_side_m'] ?? null, $plot?->left_side_m)
            && $this->sameDecimal($lotData['right_side_m'] ?? null, $plot?->right_side_m)
            && (bool) ($lotData['corner'] ?? false) === (bool) ($plot?->corner ?? false)
            && $this->sameHouse($unit, $lotData['house']);
    }

    /**
     * @param  array<string, mixed>  $house
     */
    private function sameHouse(Unit $unit, array $house): bool
    {
        $current = $unit->house;

        if ($current === null) {
            return false;
        }

        return $this->sameDecimal($house['built_area_m2'] ?? null, $current->built_area_m2)
            && $this->sameInt($house['bedrooms'] ?? null, $current->bedrooms)
            && $this->sameInt($house['suites'] ?? null, $current->suites)
            && $this->sameInt($house['bathrooms'] ?? null, $current->bathrooms)
            && $this->sameInt($house['powder_rooms'] ?? null, $current->powder_rooms)
            && $this->sameInt($house['balconies'] ?? null, $current->balconies)
            && $this->sameInt($house['parking_spaces'] ?? null, $current->parking_spaces)
            && $this->sameValue($house['solar_position'] ?? null, $current->solar_position)
            && $this->sameValue($house['sun_period'] ?? null, $current->sun_period)
            && $this->sameValue($house['ceiling_type'] ?? null, $current->ceiling_type)
            && $this->sameValue($house['opening_type'] ?? null, $current->opening_type)
            && $this->sameValue($house['flooring_type'] ?? null, $current->flooring_type);
    }

    private function sameDecimal(mixed $incoming, mixed $stored): bool
    {
        if ($incoming === null && $stored === null) {
            return true;
        }

        if ($incoming === null || $stored === null) {
            return false;
        }

        return number_format((float) $incoming, 2, '.', '') === number_format((float) $stored, 2, '.', '');
    }

    private function sameInt(mixed $incoming, mixed $stored): bool
    {
        if ($incoming === null && $stored === null) {
            return true;
        }

        if ($incoming === null || $stored === null) {
            return false;
        }

        return (int) $incoming === (int) $stored;
    }

    private function sameValue(mixed $incoming, mixed $stored): bool
    {
        if ($stored instanceof BackedEnum) {
            $stored = $stored->value;
        }

        if ($incoming === '') {
            $incoming = null;
        }

        return $incoming === $stored;
    }

    private function nullableString(mixed $value): ?string
    {
        if (! is_string($value) || $value === '') {
            return null;
        }

        return $value;
    }

    /**
     * @return array<string, mixed>
     */
    private function presentBlock(Block $block): array
    {
        return [
            'id' => (string) $block->id,
            'name' => $block->name,
            'layout' => $block->layout->value,
            'sort_order' => $block->sort_order,
            'lots' => $block->units
                ->map(fn (Unit $unit): array => $this->presentLot($unit))
                ->values()
                ->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function presentLot(Unit $unit): array
    {
        $house = $unit->house;

        return [
            'id' => (string) $unit->id,
            'code' => $unit->code,
            'grid_column' => $unit->grid_column,
            'sort_order' => $unit->sort_order,
            'area_m2' => $unit->plot?->area_m2,
            'frontage_m' => $unit->plot?->frontage_m,
            'rear_m' => $unit->plot?->rear_m,
            'left_side_m' => $unit->plot?->left_side_m,
            'right_side_m' => $unit->plot?->right_side_m,
            'corner' => (bool) ($unit->plot?->corner ?? false),
            'price' => $unit->price,
            'status' => $unit->status->value,
            'locked' => $this->isLocked($unit),
            'house' => $house === null ? null : [
                'built_area_m2' => $house->built_area_m2,
                'bedrooms' => $house->bedrooms,
                'suites' => $house->suites,
                'bathrooms' => $house->bathrooms,
                'powder_rooms' => $house->powder_rooms,
                'balconies' => $house->balconies,
                'parking_spaces' => $house->parking_spaces,
                'solar_position' => $house->solar_position?->value,
                'sun_period' => $house->sun_period?->value,
                'ceiling_type' => $house->ceiling_type?->value,
                'opening_type' => $house->opening_type?->value,
                'flooring_type' => $house->flooring_type?->value,
            ],
        ];
    }
}
