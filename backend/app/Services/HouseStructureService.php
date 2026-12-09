<?php

namespace App\Services;

use App\Enums\BlockLayout;
use App\Enums\BuildingForm;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Building;
use App\Models\Unit;
use BackedEnum;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * One house sheet on a building of form house.
 *
 * The unit still needs a parent block. That block stays out of the contract.
 *
 * @see REQ-TIPO-003
 * @see REQ-TIPO-004
 */
class HouseStructureService
{
    /**
     * @param  array<string, mixed>  $sheet
     * @return array{building_id: string, unit: array<string, mixed>}
     */
    public function save(Building $building, array $sheet): array
    {
        $this->assertAccepts($building);

        $unit = $this->soleUnit($building);

        if ($unit !== null && $this->isLocked($unit) && ! $this->sameSheet($unit, $sheet)) {
            throw ValidationException::withMessages([
                'unit' => "A unidade {$unit->code} está em venda ou vendida e não pode ser alterada.",
            ]);
        }

        DB::transaction(function () use ($building, $sheet): void {
            $block = $building->blocks()->first() ?? $building->blocks()->create([
                'name' => 'Casa',
                'layout' => BlockLayout::Single,
                'sort_order' => 0,
            ]);

            if ($block->layout !== BlockLayout::Single) {
                $block->update(['layout' => BlockLayout::Single]);
            }

            $current = $this->soleUnit($building);
            $status = $sheet['status'] ?? $current?->status->value ?? UnitStatus::Available->value;
            $attributes = [
                'code' => $sheet['code'],
                'grid_column' => 1,
                'sort_order' => 0,
                'price' => $sheet['price'] ?? null,
                'price_base' => $sheet['price'] ?? null,
                'area_m2' => $sheet['area_m2'] ?? null,
                'private_area_m2' => $sheet['area_m2'] ?? null,
                'status' => $status,
                'role' => UnitRole::Habitable,
                'floor' => null,
                'floor_id' => null,
                'tower_id' => null,
            ];

            if ($current === null) {
                $current = $building->units()->create([
                    ...$attributes,
                    'block_id' => $block->id,
                ]);
            } else {
                $current->update($attributes);
            }

            $this->upsertPlot($current, $sheet);
            $this->upsertHouse($current, $sheet['house']);
        });

        return $this->present($building->fresh() ?? $building);
    }

    /**
     * @return array{building_id: string, unit: ?array<string, mixed>}
     */
    public function present(Building $building): array
    {
        $this->assertAccepts($building);

        $unit = $this->soleUnit($building);

        return [
            'building_id' => (string) $building->id,
            'unit' => $unit === null ? null : $this->presentUnit($unit),
        ];
    }

    private function assertAccepts(Building $building): void
    {
        if ($building->form !== BuildingForm::House) {
            throw ValidationException::withMessages([
                'form' => 'Este cadastro é só de casa.',
            ]);
        }

        if ($building->towers()->exists()) {
            throw ValidationException::withMessages([
                'form' => 'A casa não tem torre.',
            ]);
        }

        if ($building->blocks()->count() > 1) {
            throw ValidationException::withMessages([
                'form' => 'A casa não aceita outra quadra.',
            ]);
        }

        if ($building->units()->count() > 1) {
            throw ValidationException::withMessages([
                'form' => 'A casa aceita uma unidade só.',
            ]);
        }
    }

    private function soleUnit(Building $building): ?Unit
    {
        return $building->units()->with(['plot', 'house', 'reservation'])->first();
    }

    /**
     * @param  array<string, mixed>  $sheet
     */
    private function upsertPlot(Unit $unit, array $sheet): void
    {
        $plot = [
            'area_m2' => $sheet['area_m2'] ?? null,
            'frontage_m' => $sheet['frontage_m'] ?? null,
            'rear_m' => $sheet['rear_m'] ?? null,
            'left_side_m' => $sheet['left_side_m'] ?? null,
            'right_side_m' => $sheet['right_side_m'] ?? null,
            'corner' => (bool) ($sheet['corner'] ?? false),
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

    private function isLocked(Unit $unit): bool
    {
        return $unit->status === UnitStatus::Sold || $unit->reservation !== null;
    }

    /**
     * @param  array<string, mixed>  $sheet
     */
    private function sameSheet(Unit $unit, array $sheet): bool
    {
        $status = $sheet['status'] ?? $unit->status->value;
        $plot = $unit->plot;

        return (string) $sheet['code'] === $unit->code
            && $status === $unit->status->value
            && $this->sameDecimal($sheet['price'] ?? null, $unit->price)
            && $this->sameDecimal($sheet['area_m2'] ?? null, $plot?->area_m2)
            && $this->sameDecimal($sheet['frontage_m'] ?? null, $plot?->frontage_m)
            && $this->sameDecimal($sheet['rear_m'] ?? null, $plot?->rear_m)
            && $this->sameDecimal($sheet['left_side_m'] ?? null, $plot?->left_side_m)
            && $this->sameDecimal($sheet['right_side_m'] ?? null, $plot?->right_side_m)
            && (bool) ($sheet['corner'] ?? false) === (bool) ($plot?->corner ?? false)
            && $this->sameHouse($unit, $sheet['house']);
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

    /**
     * @return array<string, mixed>
     */
    private function presentUnit(Unit $unit): array
    {
        $house = $unit->house;

        return [
            'id' => (string) $unit->id,
            'code' => $unit->code,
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
