<?php

namespace App\Support;

use App\Enums\BuildingForm;
use App\Enums\FloorKind;
use App\Enums\PriceMode;
use App\Enums\UnitRole;
use App\Models\Building;
use App\Models\Floor;
use App\Models\Unit;
use App\Services\UnitPriceCalculator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Card data for the builder building list, computed in batch for every listed building.
 *
 * Expects `towers_count` and `blocks_count` loaded with withCount().
 */
class BuildingListCard
{
    public function __construct(private readonly UnitPriceCalculator $prices) {}

    /**
     * @param  Collection<int, Building>  $buildings
     * @return Collection<string, array{towers_count: int, blocks_count: int, floors_above: ?array{min: int, max: int}, basements: ?array{min: int, max: int}, price_min: ?string, price_max: ?string}>
     */
    public function forBuildings(Collection $buildings): Collection
    {
        if ($buildings->isEmpty()) {
            return collect();
        }

        $ids = $buildings->pluck('id');
        $floorsByBuilding = $this->floorsByBuilding($ids);
        $frozenRanges = $this->frozenRanges($ids);
        $baseRanges = $this->baseRanges($ids);

        return $buildings->mapWithKeys(function (Building $building) use ($floorsByBuilding, $frozenRanges, $baseRanges): array {
            $floors = $building->form === BuildingForm::Vertical
                ? $this->floorCounts($floorsByBuilding->get($building->id, collect()))
                : ['floors_above' => null, 'basements' => null];

            [$min, $max] = $this->priceRange(
                $building,
                $frozenRanges->get($building->id),
                $baseRanges->get($building->id, collect()),
            );

            return [$building->id => [
                'towers_count' => (int) ($building->towers_count ?? 0),
                'blocks_count' => (int) ($building->blocks_count ?? 0),
                ...$floors,
                'price_min' => $min,
                'price_max' => $max,
            ]];
        });
    }

    /**
     * @param  Collection<int, string>  $ids
     * @return Collection<string, Collection<string, Collection<int, object>>>
     */
    private function floorsByBuilding(Collection $ids): Collection
    {
        return Floor::query()
            ->join('towers', 'towers.id', '=', 'floors.tower_id')
            ->whereIn('towers.building_id', $ids)
            ->get(['towers.building_id', 'floors.tower_id', 'floors.number', 'floors.kind'])
            ->groupBy('building_id')
            ->map(fn (Collection $rows) => $rows->groupBy('tower_id'));
    }

    /**
     * Floors above the entrance hall, or every floor above the basement when the tower has no hall.
     *
     * @param  Collection<string, Collection<int, Floor>>  $towers
     * @return array{floors_above: ?array{min: int, max: int}, basements: ?array{min: int, max: int}}
     */
    private function floorCounts(Collection $towers): array
    {
        if ($towers->isEmpty()) {
            return ['floors_above' => null, 'basements' => null];
        }

        $above = [];
        $below = [];

        foreach ($towers as $floors) {
            $hall = $floors
                ->filter(fn (Floor $floor) => $floor->kind === FloorKind::Hall)
                ->min('number');

            $above[] = $floors->filter(fn (Floor $floor) => $hall === null
                ? $floor->number >= 0
                : $floor->number > $hall)->count();
            $below[] = $floors->filter(fn (Floor $floor) => $hall === null
                ? $floor->number < 0
                : $floor->number < $hall)->count();
        }

        return [
            'floors_above' => ['min' => min($above), 'max' => max($above)],
            'basements' => ['min' => min($below), 'max' => max($below)],
        ];
    }

    /**
     * @param  Collection<int, string>  $ids
     * @return Collection<string, object>
     */
    private function frozenRanges(Collection $ids): Collection
    {
        return $this->pricedUnits($ids)
            ->whereNotNull('frozen_price_brl')
            ->selectRaw('building_id, MIN(frozen_price_brl) as min_price, MAX(frozen_price_brl) as max_price')
            ->groupBy('building_id')
            ->toBase()
            ->get()
            ->keyBy('building_id');
    }

    /**
     * @param  Collection<int, string>  $ids
     * @return Collection<string, Collection<int, object>>
     */
    private function baseRanges(Collection $ids): Collection
    {
        return $this->pricedUnits($ids)
            ->whereNull('frozen_price_brl')
            ->whereRaw('COALESCE(price_base, price) IS NOT NULL')
            ->selectRaw('building_id, price_competence, MIN(COALESCE(price_base, price)) as min_price, MAX(COALESCE(price_base, price)) as max_price')
            ->groupBy('building_id', 'price_competence')
            ->toBase()
            ->get()
            ->groupBy('building_id');
    }

    /**
     * @param  Collection<int, string>  $ids
     */
    private function pricedUnits(Collection $ids): Builder
    {
        return Unit::query()
            ->whereIn('building_id', $ids)
            ->where('role', UnitRole::Habitable)
            ->where('not_sellable', false);
    }

    /**
     * Mirrors UnitPriceCalculator::resolve() per price competence instead of per unit.
     *
     * @param  Collection<int, object>  $baseRows
     * @return array{0: ?string, 1: ?string}
     */
    private function priceRange(Building $building, ?object $frozen, Collection $baseRows): array
    {
        $values = [];

        if ($frozen !== null) {
            $values[] = (float) $frozen->min_price;
            $values[] = (float) $frozen->max_price;
        }

        $current = $this->prices->current();

        foreach ($baseRows as $row) {
            if ($building->price_mode === PriceMode::Fixed) {
                $values[] = (float) $row->min_price;
                $values[] = (float) $row->max_price;

                continue;
            }

            if ($row->price_competence === null || $current === null) {
                continue;
            }

            $index = $this->prices->indexFor($row->price_competence);

            if ($index === null || (float) $index->value == 0.0) {
                continue;
            }

            $ratio = (float) $current->value / (float) $index->value;
            $values[] = (float) $row->min_price * $ratio;
            $values[] = (float) $row->max_price * $ratio;
        }

        if ($values === []) {
            return [null, null];
        }

        return [$this->money(min($values)), $this->money(max($values))];
    }

    private function money(float $value): string
    {
        return number_format(round($value, 2, PHP_ROUND_HALF_UP), 2, '.', '');
    }
}
