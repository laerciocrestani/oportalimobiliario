<?php

namespace App\Support;

use App\Enums\BuildingForm;
use App\Models\Building;
use App\Models\Tower;
use Illuminate\Support\Collection;

class BuildingDelivery
{
    public function attach(Building $building): void
    {
        $building->setAttribute('delivery_label', $this->label($building));
    }

    public function label(Building $building): ?string
    {
        return DeliverySchedule::label($this->points($building));
    }

    public function attachTower(Tower $tower): void
    {
        $tower->setAttribute('delivery_label', DeliverySchedule::label([
            [
                'month' => $tower->delivery_month,
                'ready' => (bool) $tower->ready_to_move,
            ],
        ]));
    }

    /**
     * @param  iterable<Tower>  $towers
     */
    public function attachTowers(iterable $towers): void
    {
        foreach ($towers as $tower) {
            $this->attachTower($tower);
        }
    }

    /**
     * @param  Collection<int, Building>  $buildings
     * @return Collection<string, string|null>
     */
    public function labelsFor(Collection $buildings): Collection
    {
        if ($buildings->isEmpty()) {
            return collect();
        }

        $verticalIds = $buildings
            ->filter(fn (Building $building): bool => $building->form === BuildingForm::Vertical)
            ->pluck('id');

        $towers = $verticalIds->isEmpty()
            ? collect()
            : Tower::query()
                ->whereIn('building_id', $verticalIds)
                ->get(['building_id', 'delivery_month', 'ready_to_move'])
                ->groupBy('building_id');

        return $buildings->mapWithKeys(function (Building $building) use ($towers): array {
            $points = $building->form === BuildingForm::Vertical
                ? $towers->get($building->id, collect())->map(fn (Tower $tower): array => [
                    'month' => $tower->delivery_month,
                    'ready' => (bool) $tower->ready_to_move,
                ])->all()
                : [[
                    'month' => $building->delivery_month,
                    'ready' => (bool) $building->ready_to_move,
                ]];

            return [$building->id => DeliverySchedule::label($points)];
        });
    }

    /**
     * @return list<array{month: ?string, ready: bool}>
     */
    private function points(Building $building): array
    {
        if ($building->form !== BuildingForm::Vertical) {
            return [[
                'month' => $building->delivery_month,
                'ready' => (bool) $building->ready_to_move,
            ]];
        }

        $towers = $building->relationLoaded('towers')
            ? $building->towers
            : $building->towers()->get(['delivery_month', 'ready_to_move']);

        return $towers->map(fn (Tower $tower): array => [
            'month' => $tower->delivery_month,
            'ready' => (bool) $tower->ready_to_move,
        ])->all();
    }
}
