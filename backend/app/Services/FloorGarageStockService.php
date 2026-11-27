<?php

namespace App\Services;

use App\Enums\FloorKind;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

/**
 * @see REQ-PAV-007
 */
class FloorGarageStockService
{
    /**
     * @param  list<int>  $sourceNumbers
     */
    public function sync(Floor $consumer, array $sourceNumbers): void
    {
        $sourceNumbers = array_values(array_unique(array_map(
            static fn (mixed $number): int => (int) $number,
            $sourceNumbers,
        )));

        if ($sourceNumbers !== [] && $consumer->kind === FloorKind::Garage) {
            throw ValidationException::withMessages([
                'towers' => 'Pavimento de garagem não pode ter estoque de vagas.',
            ]);
        }

        $floors = Floor::query()
            ->where('tower_id', $consumer->tower_id)
            ->get()
            ->keyBy(fn (Floor $floor): int => (int) $floor->number);

        $sourcesById = [];

        foreach ($sourceNumbers as $number) {
            $source = $floors->get($number);

            if (! $source instanceof Floor || ! in_array($source->kind, [FloorKind::Garage, FloorKind::Hall], true)) {
                throw ValidationException::withMessages([
                    'towers' => 'A origem da garagem precisa ser um pavimento garagem ou hall da mesma torre.',
                ]);
            }

            $sourcesById[(string) $source->id] = $source;
        }

        $existing = $consumer->stockLinks()->get();
        $removing = $existing->filter(
            fn (FloorGarageStock $stock): bool => ! array_key_exists((string) $stock->garage_floor_id, $sourcesById),
        );

        foreach ($removing as $stock) {
            $source = $floors->first(
                fn (Floor $floor): bool => (string) $floor->id === (string) $stock->garage_floor_id,
            );

            if ($source instanceof Floor) {
                $this->assertSourceCanBeRemoved($consumer, $source);
            }
        }

        foreach ($removing as $stock) {
            $stock->delete();
        }

        $keptIds = $existing
            ->reject(fn (FloorGarageStock $stock): bool => $removing->contains($stock))
            ->map(fn (FloorGarageStock $stock): string => (string) $stock->garage_floor_id)
            ->all();

        foreach ($sourcesById as $sourceId => $source) {
            if (in_array($sourceId, $keptIds, true)) {
                continue;
            }

            $consumer->stockLinks()->create([
                'tenant_id' => $consumer->tenant_id,
                'garage_floor_id' => $source->id,
            ]);
        }
    }

    private function assertSourceCanBeRemoved(Floor $consumer, Floor $source): void
    {
        $restricted = Unit::query()
            ->where('garage_floor_id', $source->id)
            ->where(function (Builder $query) use ($consumer): void {
                $this->constrainUnitToFloor($query, $consumer);
            })
            ->exists();

        if ($restricted) {
            throw ValidationException::withMessages([
                'towers' => 'Não é possível remover a origem de garagem enquanto uma unidade deste pavimento ainda a restringe.',
            ]);
        }

        $assigned = UnitGarageAssignment::query()
            ->whereHas('unit', function (Builder $query) use ($consumer): void {
                $this->constrainUnitToFloor($query, $consumer);
            })
            ->whereHas('garageUnit', function (Builder $query) use ($source): void {
                $this->constrainUnitToFloor($query, $source);
            })
            ->exists();

        if ($assigned) {
            throw ValidationException::withMessages([
                'towers' => 'Não é possível remover a origem de garagem enquanto houver vaga presa de uma unidade deste pavimento.',
            ]);
        }
    }

    private function constrainUnitToFloor(Builder $query, Floor $floor): void
    {
        $query->where(function (Builder $query) use ($floor): void {
            $query->where('floor_id', $floor->id)
                ->orWhere(function (Builder $query) use ($floor): void {
                    $query->where('tower_id', $floor->tower_id)
                        ->where('floor', $floor->number);
                });
        });
    }
}
