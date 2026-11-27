<?php

namespace App\Services;

use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\FloorGarageStock;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @see REQ-PAV-008
 * @see REQ-PAV-009
 * @see REQ-PAV-012
 */
class UnitGarageAssignmentService
{
    /**
     * @param  list<string>  $garageUnitIds
     */
    public function sync(Unit $unit, bool $noGarage, ?string $garageFloorId, array $garageUnitIds): void
    {
        $garageUnitIds = array_values(array_unique(array_map(
            fn (mixed $id): string => (string) $id,
            $garageUnitIds,
        )));

        DB::transaction(function () use ($unit, $noGarage, $garageFloorId, $garageUnitIds): void {
            $currentIds = $this->assignedGarageIds($unit);

            $lockIds = collect($currentIds)
                ->when(! $noGarage, fn (Collection $ids): Collection => $ids->merge($garageUnitIds))
                ->push((string) $unit->id)
                ->unique()
                ->sort()
                ->values()
                ->all();

            /** @var Collection<string, Unit> $lockedUnits */
            $lockedUnits = Unit::query()
                ->whereIn('id', $lockIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy(fn (Unit $locked): string => (string) $locked->id);

            $unit->refresh();

            $currentIds = UnitGarageAssignment::query()
                ->where('unit_id', $unit->id)
                ->orderBy('garage_unit_id')
                ->lockForUpdate()
                ->pluck('garage_unit_id')
                ->map(fn (mixed $id): string => (string) $id)
                ->all();

            if ($noGarage) {
                $this->releaseAssignments($currentIds, $lockedUnits);
                $unit->update([
                    'no_garage' => true,
                    'garage_floor_id' => null,
                ]);

                return;
            }

            $stockSourceIds = $this->stockSourceIds($unit);
            $this->assertGarageFloor($garageFloorId, $stockSourceIds);
            $this->assertGarages($unit, $garageUnitIds, $lockedUnits, $stockSourceIds, $garageFloorId);

            $removing = array_values(array_diff($currentIds, $garageUnitIds));
            $this->releaseAssignments($removing, $lockedUnits);

            $kept = array_flip($currentIds);

            foreach ($garageUnitIds as $garageId) {
                if (isset($kept[$garageId])) {
                    continue;
                }

                $unit->garageAssignments()->create([
                    'tenant_id' => $unit->tenant_id,
                    'garage_unit_id' => $garageId,
                ]);
            }

            $unit->update([
                'no_garage' => false,
                'garage_floor_id' => $garageFloorId,
            ]);
        });
    }

    public function unlink(Unit $garage): void
    {
        DB::transaction(function () use ($garage): void {
            $locked = Unit::query()->whereKey($garage->getKey())->lockForUpdate()->first();

            $reserved = $locked instanceof Unit && DB::table('reservation_garage_units')
                ->where('unit_id', $locked->getKey())
                ->exists();

            if (
                ! $locked instanceof Unit
                || $locked->role !== UnitRole::Garage
                || $locked->status !== UnitStatus::Available
                || $reserved
            ) {
                throw ValidationException::withMessages([
                    'garage_unit_ids' => 'Não é possível desvincular uma vaga que não está disponível ou que está em uma reserva.',
                ]);
            }

            UnitGarageAssignment::query()
                ->where('garage_unit_id', $locked->getKey())
                ->delete();
        });
    }

    /**
     * @return list<string>
     */
    private function assignedGarageIds(Unit $unit): array
    {
        return UnitGarageAssignment::query()
            ->where('unit_id', $unit->id)
            ->pluck('garage_unit_id')
            ->map(fn (mixed $id): string => (string) $id)
            ->all();
    }

    /**
     * @return list<string>
     */
    private function stockSourceIds(Unit $unit): array
    {
        if ($unit->floor_id === null) {
            return [];
        }

        return FloorGarageStock::query()
            ->where('floor_id', $unit->floor_id)
            ->pluck('garage_floor_id')
            ->map(fn (mixed $id): string => (string) $id)
            ->all();
    }

    /**
     * @param  list<string>  $stockSourceIds
     */
    private function assertGarageFloor(?string $garageFloorId, array $stockSourceIds): void
    {
        if ($garageFloorId === null) {
            return;
        }

        if (! in_array($garageFloorId, $stockSourceIds, true)) {
            throw ValidationException::withMessages([
                'garage_floor_id' => 'A restrição de garagem precisa apontar para uma origem do estoque deste pavimento.',
            ]);
        }
    }

    /**
     * @param  list<string>  $garageUnitIds
     * @param  Collection<string, Unit>  $lockedUnits
     * @param  list<string>  $stockSourceIds
     */
    private function assertGarages(
        Unit $unit,
        array $garageUnitIds,
        Collection $lockedUnits,
        array $stockSourceIds,
        ?string $garageFloorId,
    ): void {
        if ($garageUnitIds === []) {
            return;
        }

        $taken = UnitGarageAssignment::query()
            ->whereIn('garage_unit_id', $garageUnitIds)
            ->where('unit_id', '!=', $unit->id)
            ->pluck('garage_unit_id')
            ->map(fn (mixed $id): string => (string) $id)
            ->all();

        foreach ($garageUnitIds as $id) {
            $garage = $lockedUnits->get($id);

            if (! $garage instanceof Unit) {
                throw ValidationException::withMessages([
                    'garage_unit_ids' => 'Uma ou mais vagas não foram encontradas.',
                ]);
            }

            $onStock = in_array((string) $garage->floor_id, $stockSourceIds, true);
            $onRestrictedFloor = $garageFloorId === null
                || (string) $garage->floor_id === $garageFloorId;

            if (
                $garage->role !== UnitRole::Garage
                || $garage->status !== UnitStatus::Available
                || (string) $garage->building_id !== (string) $unit->building_id
                || ! $onStock
                || ! $onRestrictedFloor
            ) {
                throw ValidationException::withMessages([
                    'garage_unit_ids' => 'A vaga precisa estar disponível e pertencer ao estoque deste pavimento.',
                ]);
            }

            if (in_array($id, $taken, true)) {
                throw ValidationException::withMessages([
                    'garage_unit_ids' => 'Esta vaga já está presa a outra unidade.',
                ]);
            }
        }
    }

    /**
     * @param  list<string>  $garageUnitIds
     * @param  Collection<string, Unit>  $lockedUnits
     */
    private function releaseAssignments(array $garageUnitIds, Collection $lockedUnits): void
    {
        foreach ($garageUnitIds as $id) {
            $garage = $lockedUnits->get($id);

            if (! $garage instanceof Unit) {
                throw ValidationException::withMessages([
                    'garage_unit_ids' => 'Não é possível desvincular uma vaga que não está disponível ou que está em uma reserva.',
                ]);
            }

            $this->unlink($garage);
        }
    }
}
