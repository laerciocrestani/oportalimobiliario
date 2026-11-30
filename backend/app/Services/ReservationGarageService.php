<?php

namespace App\Services;

use App\Enums\FloorKind;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\FloorGarageStock;
use App\Models\Reservation;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * @see REQ-RGS-001
 * @see REQ-RGS-003
 * @see REQ-RGS-004
 * @see REQ-PAV-009
 * @see REQ-PAV-010
 * @see REQ-PAV-011
 * @see REQ-PAV-013
 */
class ReservationGarageService
{
    /**
     * Validate garage IDs against the primary unit (no locks). Call before locking.
     *
     * @param  list<string>  $garageUnitIds
     * @return list<string>
     */
    public function normalizeIds(array $garageUnitIds): array
    {
        return collect($garageUnitIds)
            ->map(fn ($id) => (string) $id)
            ->filter(fn (string $id) => Str::isUuid($id))
            ->unique()
            ->sort()
            ->values()
            ->all();
    }

    /**
     * Lock primary + garage units in id order. Call inside a DB transaction.
     *
     * An unassigned garage spot may be the primary unit. Habitable units keep
     * their assigned spots even when the client omits those ids.
     *
     * @param  list<string>  $garageUnitIds
     * @return array{0: Unit, 1: Collection<int, Unit>}
     */
    public function lockPrimaryAndGarages(Unit $primaryUnit, array $garageUnitIds): array
    {
        $requestedIds = $this->normalizeIds($garageUnitIds);

        if ($primaryUnit->block_id !== null && $requestedIds !== []) {
            abort(422, 'Lote não recebe vaga de garagem.');
        }

        if ($primaryUnit->relationLoaded('floorRecord') === false) {
            $primaryUnit->load('floorRecord');
        }

        $prefetchedAssigned = $this->shouldUnionAssignments($primaryUnit)
            ? $this->assignedGarageIds((string) $primaryUnit->id)
            : [];

        $locked = $this->lockUnits([
            (string) $primaryUnit->id,
            ...$requestedIds,
            ...$prefetchedAssigned,
        ]);

        $primary = $locked->get((string) $primaryUnit->id);

        if (! $primary instanceof Unit) {
            abort(422, 'Unidade não encontrada.');
        }

        if (! $primary->isForSale()) {
            abort(422, 'Esta unidade não entra na comercialização.');
        }

        if ($primary->block_id !== null) {
            return [$primary, collect()];
        }

        if ($primary->isGarage()) {
            $this->assertStandaloneGarage($primary, $requestedIds);

            return [$primary, collect()];
        }

        return [$primary, $this->lockHabitableGarages($primary, $requestedIds, $locked)];
    }

    /**
     * Free spot ids the broker may add besides the unit's assigned garages.
     *
     * @return list<string>
     */
    public function allowedGarageIds(Unit $primary): array
    {
        if ($primary->isGarage() || $primary->no_garage || $primary->block_id !== null) {
            return [];
        }

        $sourceIds = $this->stockSourceIds($primary);

        if ($sourceIds === []) {
            return [];
        }

        if ($primary->garage_floor_id !== null) {
            $restricted = (string) $primary->garage_floor_id;

            if (! in_array($restricted, $sourceIds, true)) {
                return [];
            }

            $sourceIds = [$restricted];
        }

        return Unit::query()
            ->withoutGlobalScope('tenant')
            ->where('building_id', $primary->building_id)
            ->where('role', UnitRole::Garage)
            ->where('status', UnitStatus::Available)
            ->forSale()
            ->whereIn('floor_id', $sourceIds)
            ->whereNotIn('id', UnitGarageAssignment::query()
                ->withoutGlobalScope('tenant')
                ->select('garage_unit_id'))
            ->orderBy('id')
            ->pluck('id')
            ->map(fn (mixed $id): string => (string) $id)
            ->all();
    }

    /**
     * @param  list<string>  $requestedIds
     */
    private function assertStandaloneGarage(Unit $primary, array $requestedIds): void
    {
        $linked = UnitGarageAssignment::query()
            ->withoutGlobalScope('tenant')
            ->where('garage_unit_id', $primary->id)
            ->lockForUpdate()
            ->exists();

        if ($linked) {
            abort(422, 'Esta vaga está presa a uma unidade e não pode ser vendida sozinha.');
        }

        foreach ($requestedIds as $id) {
            if ($id === (string) $primary->id) {
                abort(422, 'A unidade principal não pode ser listada como vaga.');
            }
        }

        if ($requestedIds !== []) {
            abort(422, 'Uma vaga vendida avulsa não aceita outras vagas.');
        }
    }

    /**
     * @param  list<string>  $requestedIds
     * @param  Collection<string, Unit>  $locked
     * @return Collection<int, Unit>
     */
    private function lockHabitableGarages(Unit $primary, array $requestedIds, Collection $locked): Collection
    {
        if ($primary->no_garage) {
            if ($requestedIds !== []) {
                abort(422, 'Unidade sem vaga não aceita garagem na reserva.');
            }

            return collect();
        }

        $stockSourceIds = $this->stockSourceIds($primary);

        if ($stockSourceIds === [] && $requestedIds !== []) {
            abort(422, 'Este pavimento não possui estoque de garagem.');
        }

        $assignedIds = $this->assignedGarageIds((string) $primary->id, lock: true);
        $missing = array_values(array_diff($assignedIds, $locked->keys()->all()));

        if ($missing !== []) {
            $locked = $locked->merge($this->lockUnits($missing));
        }

        $garageIds = collect($requestedIds)
            ->merge($assignedIds)
            ->unique()
            ->sort()
            ->values()
            ->all();

        if ($garageIds === []) {
            return collect();
        }

        $owners = UnitGarageAssignment::query()
            ->withoutGlobalScope('tenant')
            ->whereIn('garage_unit_id', $garageIds)
            ->lockForUpdate()
            ->get()
            ->mapWithKeys(fn (UnitGarageAssignment $row): array => [
                (string) $row->garage_unit_id => (string) $row->unit_id,
            ]);

        $reservedIds = DB::table('reservation_garage_units')
            ->whereIn('unit_id', $garageIds)
            ->pluck('unit_id')
            ->map(fn (mixed $id): string => (string) $id)
            ->all();

        $restrictedFloorId = $primary->garage_floor_id !== null
            ? (string) $primary->garage_floor_id
            : null;

        $garages = collect();

        foreach ($garageIds as $id) {
            $garage = $locked->get($id);

            if (! $garage instanceof Unit) {
                abort(422, 'Uma ou mais vagas de garagem não foram encontradas.');
            }

            if ($id === (string) $primary->id) {
                abort(422, 'A unidade principal não pode ser listada como vaga.');
            }

            if (! $garage->isGarage()) {
                abort(422, 'Somente unidades de garagem podem ser atreladas como vaga.');
            }

            if ((string) $garage->building_id !== (string) $primary->building_id) {
                abort(422, 'As vagas devem pertencer ao mesmo empreendimento da unidade.');
            }

            if ($garage->status !== UnitStatus::Available) {
                abort(422, 'Esta unidade acaba de ser pré-reservada por outro corretor.');
            }

            if (! $garage->isForSale()) {
                abort(422, 'Esta vaga não entra na comercialização.');
            }

            if (in_array($id, $reservedIds, true)) {
                abort(422, 'Esta vaga já está em uma reserva.');
            }

            $ownerId = $owners->get($id);
            $assignedToPrimary = $ownerId === (string) $primary->id;

            if (is_string($ownerId) && ! $assignedToPrimary) {
                abort(422, 'Esta vaga já está presa a outra unidade.');
            }

            if (! $assignedToPrimary) {
                $onStock = in_array((string) $garage->floor_id, $stockSourceIds, true);

                if (! $onStock) {
                    abort(422, 'A vaga precisa pertencer ao estoque deste pavimento.');
                }

                if ($restrictedFloorId !== null && (string) $garage->floor_id !== $restrictedFloorId) {
                    abort(422, 'A vaga precisa pertencer ao pavimento de garagem restrito da unidade.');
                }
            }

            $garages->push($garage);
        }

        return $garages;
    }

    private function shouldUnionAssignments(Unit $unit): bool
    {
        return ! $unit->isGarage() && ! $unit->no_garage && $unit->block_id === null;
    }

    /**
     * @return list<string>
     */
    private function assignedGarageIds(string $unitId, bool $lock = false): array
    {
        $query = UnitGarageAssignment::query()
            ->withoutGlobalScope('tenant')
            ->where('unit_id', $unitId)
            ->orderBy('garage_unit_id');

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query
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
            ->withoutGlobalScope('tenant')
            ->where('floor_id', $unit->floor_id)
            ->pluck('garage_floor_id')
            ->map(fn (mixed $id): string => (string) $id)
            ->all();
    }

    /**
     * @param  list<string>  $ids
     * @return Collection<string, Unit>
     */
    private function lockUnits(array $ids): Collection
    {
        $ids = collect($ids)
            ->map(fn (mixed $id): string => (string) $id)
            ->unique()
            ->sort()
            ->values()
            ->all();

        if ($ids === []) {
            return collect();
        }

        return Unit::query()
            ->withoutGlobalScope('tenant')
            ->with('floorRecord')
            ->whereIn('id', $ids)
            ->lockForUpdate()
            ->orderBy('id')
            ->get()
            ->keyBy(fn (Unit $unit): string => (string) $unit->id);
    }

    /**
     * Persist pivot and set garage status to match the reservation hold.
     *
     * @param  Collection<int, Unit>  $garages
     */
    public function attachLocked(Reservation $reservation, Collection $garages, UnitStatus $status): void
    {
        foreach ($garages as $garage) {
            $garage->update(['status' => $status]);
            $reservation->garageUnits()->attach($garage->id, [
                'tenant_id' => $reservation->tenant_id,
            ]);
        }
    }

    public function syncStatus(Reservation $reservation, UnitStatus $status): void
    {
        $reservation->loadMissing('garageUnits');

        $ids = $reservation->garageUnits->pluck('id')->sort()->values()->all();

        if ($ids === []) {
            return;
        }

        $locked = Unit::query()
            ->withoutGlobalScope('tenant')
            ->whereIn('id', $ids)
            ->lockForUpdate()
            ->orderBy('id')
            ->get();

        foreach ($locked as $garage) {
            $garage->update(['status' => $status]);
        }
    }

    /**
     * Set garage units back to available and detach pivot rows.
     */
    public function detachAndRelease(Reservation $reservation): void
    {
        $reservation->loadMissing('garageUnits');

        $ids = $reservation->garageUnits->pluck('id')->sort()->values()->all();

        if ($ids !== []) {
            $locked = Unit::query()
                ->withoutGlobalScope('tenant')
                ->whereIn('id', $ids)
                ->lockForUpdate()
                ->orderBy('id')
                ->get();

            foreach ($locked as $garage) {
                if ($garage->status !== UnitStatus::Sold) {
                    $garage->update(['status' => UnitStatus::Available]);
                }
            }
        }

        $reservation->garageUnits()->detach();
    }

    /**
     * @return list<array{id: int, code: string, price: mixed, status: string, private_area_m2: mixed, floor_kind: string}>
     */
    public static function serializeGarageUnits(Reservation $reservation): array
    {
        $reservation->loadMissing('garageUnits.floorRecord');

        return $reservation->garageUnits
            ->map(fn (Unit $unit) => [
                'id' => $unit->id,
                'code' => $unit->code,
                'price' => $unit->price,
                'status' => $unit->status instanceof UnitStatus ? $unit->status->value : (string) $unit->status,
                'private_area_m2' => $unit->private_area_m2,
                'floor_kind' => FloorKind::Garage->value,
            ])
            ->values()
            ->all();
    }
}
