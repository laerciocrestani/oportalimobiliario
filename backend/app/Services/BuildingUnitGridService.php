<?php

namespace App\Services;

use App\Enums\BuildingCategory;
use App\Enums\FloorKind;
use App\Enums\FloorUnitType;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Building;
use App\Models\Floor;
use App\Models\Tower;
use App\Models\Unit;
use App\Support\AmenityPresentation;
use App\Support\FloorStructureRules;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/**
 * @see REQ-WIZ-005
 * @see REQ-WIZ-006
 * @see REQ-WIZ-007
 * @see REQ-WIZ-008
 * @see REQ-WIZ-009
 * @see REQ-WZR-006
 * @see REQ-WZR-007
 * @see REQ-PAV-002
 * @see REQ-PAV-008
 * @see REQ-PAV-009
 */
class BuildingUnitGridService
{
    public function __construct(
        private AmenityAssignmentService $amenities,
        private UnitGarageAssignmentService $garages,
    ) {}

    /**
     * @param  list<array<string, mixed>>  $towers
     */
    public function replace(Building $building, array $towers): Building
    {
        app(BuildingFormGuard::class)->assertVerticalStructure($building);

        DB::transaction(function () use ($building, $towers): void {
            $building->load(['towers.floors', 'amenities']);

            $towers = $this->normalizeGrid($building, $towers);
            $this->assertCompleteGrid($building, $towers);
            $locked = $this->lockedUnits($building);
            $this->assertLockedUnitsKept($locked, $towers);

            /** @var list<array{unit: Unit, tower: Tower, data: array<string, mixed>, towerIndex: int, floorIndex: int, unitIndex: int}> $plans */
            $plans = [];

            foreach ($towers as $towerIndex => $towerData) {
                $tower = $building->towers->firstWhere('id', (string) $towerData['id']);

                if ($tower === null) {
                    continue;
                }

                if (array_key_exists('reference_floor', $towerData)) {
                    $tower->update([
                        'reference_floor' => $towerData['reference_floor'],
                    ]);
                }

                $this->deleteOmittedUnits($tower, $towerData, $locked);

                foreach ($towerData['floors'] as $floorIndex => $floorData) {
                    $number = (int) $floorData['number'];
                    $floor = $tower->floors->first(
                        fn (Floor $candidate): bool => (int) $candidate->number === $number,
                    );

                    if ($floor === null) {
                        continue;
                    }

                    $attributes = [
                        'kind' => $floorData['kind'] instanceof FloorKind
                            ? $floorData['kind']
                            : FloorKind::from($floorData['kind']),
                        'customized' => (bool) ($floorData['customized'] ?? false),
                    ];

                    if (array_key_exists('unit_type', $floorData)) {
                        $unitType = $floorData['unit_type'];
                        $attributes['unit_type'] = $unitType instanceof FloorUnitType
                            ? $unitType->value
                            : ($unitType === null || $unitType === '' ? null : FloorUnitType::from((string) $unitType)->value);
                    }

                    if (array_key_exists('not_sellable', $floorData)) {
                        $attributes['not_sellable'] = (bool) $floorData['not_sellable'];
                    }

                    $floor->update($attributes);

                    foreach ($floorData['units'] as $unitIndex => $unitData) {
                        if ($this->isLockedUnit($locked, $tower, $unitData)) {
                            continue;
                        }

                        $existing = Unit::query()
                            ->where('tower_id', $tower->id)
                            ->where('code', (string) $unitData['code'])
                            ->first();

                        $attributes = $this->unitAttributes($unitData, $tower->id, $floor->id, $number);

                        if ($existing === null) {
                            $attributes['status'] = UnitStatus::Available;
                            $unit = $building->units()->create($attributes);
                        } else {
                            $existing->update($attributes);
                            $unit = $existing;
                        }

                        if (array_key_exists('amenity_ids', $unitData)) {
                            $this->amenities->syncUnitExtras($unit, $unitData['amenity_ids'] ?? []);
                        }

                        $plans[] = [
                            'unit' => $unit,
                            'tower' => $tower,
                            'data' => $unitData,
                            'towerIndex' => $towerIndex,
                            'floorIndex' => $floorIndex,
                            'unitIndex' => $unitIndex,
                        ];
                    }
                }
            }

            foreach ($plans as $plan) {
                $this->syncUnitGarage(
                    $plan['unit'],
                    $plan['tower'],
                    $plan['data'],
                    $plan['towerIndex'],
                    $plan['floorIndex'],
                    $plan['unitIndex'],
                );
            }

            $building->update(['wizard_step' => max((int) $building->wizard_step, 3)]);
        });

        $fresh = $building->fresh([
            'towers' => fn ($query) => $query->orderBy('sort_order')->orderBy('name'),
            'towers.floors' => fn ($query) => $query->orderBy('number'),
            'towers.units' => fn ($query) => $query->orderByDesc('floor')->orderBy('code'),
            'units' => fn ($query) => $query->orderByDesc('floor')->orderBy('code'),
            ...AmenityPresentation::buildingEagerLoad(),
        ]) ?? $building;

        $fresh->setAttribute('units_summary', $fresh->computeUnitsSummary());
        $fresh->towers->each(function (Tower $tower): void {
            $tower->setAttribute('units_summary', $tower->computeUnitsSummary());
        });

        return $fresh;
    }

    /**
     * @param  array<string, mixed>  $unitData
     * @return array<string, mixed>
     */
    private function unitAttributes(array $unitData, string $towerId, string $floorId, int $number): array
    {
        $area = $this->blankToNull($unitData['area_m2'] ?? null);
        $private = $this->blankToNull($unitData['private_area_m2'] ?? null) ?? $area;
        $price = $this->blankToNull($unitData['price'] ?? null);
        $priceBase = $this->blankToNull($unitData['price_base'] ?? null) ?? $price;
        $role = $unitData['role'] instanceof UnitRole
            ? $unitData['role']
            : UnitRole::from((string) $unitData['role']);

        return [
            'tower_id' => $towerId,
            'floor_id' => $floorId,
            'floor' => $number,
            'code' => $unitData['code'],
            'role' => $role,
            'area_m2' => $private,
            'private_area_m2' => $private,
            'total_area_m2' => $this->blankToNull($unitData['total_area_m2'] ?? null),
            'bedrooms' => $this->nullableInt($unitData['bedrooms'] ?? null),
            'bathrooms' => $this->nullableInt($unitData['bathrooms'] ?? null),
            'suites' => $this->nullableInt($unitData['suites'] ?? null),
            'powder_rooms' => $this->nullableInt($unitData['powder_rooms'] ?? null),
            'balconies' => $this->nullableInt($unitData['balconies'] ?? null),
            'price' => $priceBase,
            'price_base' => $priceBase,
            'price_competence' => $this->blankToNull($unitData['price_competence'] ?? null),
            'property_position' => $this->blankToNull($unitData['property_position'] ?? null),
            'solar_position' => $this->blankToNull($unitData['solar_position'] ?? null),
            'sun_period' => $this->blankToNull($unitData['sun_period'] ?? null),
            'ceiling_type' => $this->blankToNull($unitData['ceiling_type'] ?? null),
            'opening_type' => $this->blankToNull($unitData['opening_type'] ?? null),
            'flooring_type' => $this->blankToNull($unitData['flooring_type'] ?? null),
            ...(array_key_exists('not_sellable', $unitData) ? ['not_sellable' => (bool) $unitData['not_sellable']] : []),
        ];
    }

    private function blankToNull(mixed $value): mixed
    {
        return $value === '' ? null : $value;
    }

    private function nullableInt(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        return (int) $value;
    }

    /**
     * @param  list<array<string, mixed>>  $towers
     * @return list<array<string, mixed>>
     */
    private function normalizeGrid(Building $building, array $towers): array
    {
        $category = $this->buildingCategory($building);

        foreach ($towers as $towerIndex => $towerData) {
            $halls = 0;

            foreach ($towerData['floors'] as $floorIndex => $floorData) {
                $number = (int) $floorData['number'];

                try {
                    FloorStructureRules::assertFloorNumber($number);
                } catch (InvalidArgumentException) {
                    throw ValidationException::withMessages([
                        "towers.{$towerIndex}.floors.{$floorIndex}.number" => 'O número 1 não é um pavimento válido.',
                    ]);
                }

                $kind = $this->floorKind($floorData);

                if (! in_array($kind, FloorStructureRules::allowedKinds($category, $number), true)) {
                    throw ValidationException::withMessages([
                        "towers.{$towerIndex}.floors.{$floorIndex}.kind" => $this->floorKindMessage($number),
                    ]);
                }

                if ($kind === FloorKind::Hall) {
                    $halls++;
                }

                /** @var array<string, int> $positions */
                $positions = [];

                foreach ($floorData['units'] as $unitIndex => $unitData) {
                    $roleKey = "towers.{$towerIndex}.floors.{$floorIndex}.units.{$unitIndex}.role";
                    $role = $this->resolveUnitRole($kind, $category, $unitData, $roleKey);
                    $positions[$role->value] = ($positions[$role->value] ?? 0) + 1;
                    $expected = FloorStructureRules::unitCode($number, $role, $positions[$role->value]);
                    $code = trim((string) ($unitData['code'] ?? ''));

                    if ($code !== '' && $code !== $expected) {
                        throw ValidationException::withMessages([
                            "towers.{$towerIndex}.floors.{$floorIndex}.units.{$unitIndex}.code" => "O código da unidade deve ser {$expected}.",
                        ]);
                    }

                    $towers[$towerIndex]['floors'][$floorIndex]['units'][$unitIndex]['code'] = $code === '' ? $expected : $code;

                    $towers[$towerIndex]['floors'][$floorIndex]['units'][$unitIndex]['role'] = $role->value;
                }
            }

            if ($halls > 1) {
                throw ValidationException::withMessages([
                    "towers.{$towerIndex}.floors" => 'A torre não pode ter mais de um hall.',
                ]);
            }
        }

        return $towers;
    }

    /**
     * @param  array<string, mixed>  $unitData
     */
    private function resolveUnitRole(FloorKind $kind, BuildingCategory $category, array $unitData, string $errorKey): UnitRole
    {
        $role = $this->requestedRole($unitData);

        if ($kind === FloorKind::Garage) {
            return UnitRole::Garage;
        }

        if ($kind === FloorKind::Residential || $kind === FloorKind::Commercial) {
            if ($role === UnitRole::Garage) {
                throw ValidationException::withMessages([
                    $errorKey => 'Unidades deste pavimento devem ser habitáveis.',
                ]);
            }

            return UnitRole::Habitable;
        }

        $role ??= UnitRole::Habitable;

        if ($role === UnitRole::Habitable && $category === BuildingCategory::Residential) {
            throw ValidationException::withMessages([
                $errorKey => 'O hall residencial não aceita unidade habitável.',
            ]);
        }

        return $role;
    }

    /**
     * @param  array<string, mixed>  $unitData
     */
    private function requestedRole(array $unitData): ?UnitRole
    {
        if (! array_key_exists('role', $unitData) || $unitData['role'] === null || $unitData['role'] === '') {
            return null;
        }

        $role = $unitData['role'];

        return $role instanceof UnitRole ? $role : UnitRole::from((string) $role);
    }

    /**
     * @param  array<string, mixed>  $unitData
     */
    private function syncUnitGarage(
        Unit $unit,
        Tower $tower,
        array $unitData,
        int $towerIndex,
        int $floorIndex,
        int $unitIndex,
    ): void {
        $touchesGarage = array_key_exists('no_garage', $unitData)
            || array_key_exists('garage_floor_number', $unitData)
            || array_key_exists('assigned_garage_codes', $unitData);

        if (! $touchesGarage) {
            return;
        }

        $noGarage = array_key_exists('no_garage', $unitData)
            ? (bool) $unitData['no_garage']
            : (bool) $unit->no_garage;

        if ($noGarage) {
            $this->garages->sync($unit, true, null, []);

            return;
        }

        $floorKey = "towers.{$towerIndex}.floors.{$floorIndex}.units.{$unitIndex}.garage_floor_number";
        $codesKey = "towers.{$towerIndex}.floors.{$floorIndex}.units.{$unitIndex}.assigned_garage_codes";

        $garageFloorId = array_key_exists('garage_floor_number', $unitData)
            ? $this->resolveGarageFloorId($tower, $unitData['garage_floor_number'], $floorKey)
            : ($unit->garage_floor_id !== null ? (string) $unit->garage_floor_id : null);

        $garageUnitIds = array_key_exists('assigned_garage_codes', $unitData)
            ? $this->garageUnitIds($tower, is_array($unitData['assigned_garage_codes']) ? $unitData['assigned_garage_codes'] : [], $codesKey)
            : $unit->garageAssignments()
                ->pluck('garage_unit_id')
                ->map(fn (mixed $id): string => (string) $id)
                ->all();

        $this->garages->sync($unit, false, $garageFloorId, $garageUnitIds);
    }

    private function resolveGarageFloorId(Tower $tower, mixed $number, string $errorKey): ?string
    {
        if ($number === null || $number === '') {
            return null;
        }

        $floor = $tower->floors->first(
            fn (Floor $candidate): bool => (int) $candidate->number === (int) $number,
        );

        if (! $floor instanceof Floor) {
            throw ValidationException::withMessages([
                $errorKey => 'O pavimento de garagem não existe nesta torre.',
            ]);
        }

        return (string) $floor->id;
    }

    /**
     * @param  list<mixed>  $codes
     * @return list<string>
     */
    private function garageUnitIds(Tower $tower, array $codes, string $errorKey): array
    {
        $normalized = array_map(
            fn (mixed $code): string => trim((string) $code),
            $codes,
        );

        if ($normalized === []) {
            return [];
        }

        $found = Unit::query()
            ->where('tower_id', $tower->id)
            ->whereIn('code', $normalized)
            ->get()
            ->keyBy(fn (Unit $unit): string => $unit->code);

        $ids = [];

        foreach ($normalized as $code) {
            if ($code === '') {
                throw ValidationException::withMessages([
                    $errorKey => 'A vaga informada não existe nesta torre.',
                ]);
            }

            $match = $found->get($code);

            if (! $match instanceof Unit) {
                throw ValidationException::withMessages([
                    $errorKey => "A vaga {$code} não existe nesta torre.",
                ]);
            }

            $ids[] = (string) $match->id;
        }

        return array_values(array_unique($ids));
    }

    /**
     * @param  Collection<int, Unit>  $locked
     * @param  array<string, mixed>  $towerData
     */
    private function deleteOmittedUnits(Tower $tower, array $towerData, Collection $locked): void
    {
        $codes = collect($towerData['floors'])
            ->flatMap(fn (array $floor): array => array_map(
                fn (array $unit): string => (string) $unit['code'],
                $floor['units'],
            ))
            ->all();

        $deletable = Unit::query()->where('tower_id', $tower->id);

        if ($codes !== []) {
            $deletable->whereNotIn('code', $codes);
        }

        if ($locked->isNotEmpty()) {
            $deletable->whereNotIn('id', $locked->modelKeys());
        }

        $deletable->delete();
    }

    /**
     * @param  Collection<int, Unit>  $locked
     * @param  array<string, mixed>  $unitData
     */
    private function isLockedUnit(Collection $locked, Tower $tower, array $unitData): bool
    {
        return $locked->contains(
            fn (Unit $unit): bool => (string) $unit->tower_id === (string) $tower->id
                && $unit->code === (string) $unitData['code'],
        );
    }

    /**
     * @param  list<array<string, mixed>>  $towers
     */
    private function assertCompleteGrid(Building $building, array $towers): void
    {
        $seenTowerIds = [];

        foreach ($towers as $towerIndex => $towerData) {
            $towerId = (string) $towerData['id'];

            if (in_array($towerId, $seenTowerIds, true)) {
                throw ValidationException::withMessages([
                    'towers' => 'Each tower may appear only once in the unit grid.',
                ]);
            }

            $seenTowerIds[] = $towerId;

            $tower = $building->towers->firstWhere('id', $towerId);

            if ($tower === null) {
                throw ValidationException::withMessages([
                    'towers' => 'Tower does not belong to this building.',
                ]);
            }

            $payloadNumbers = collect($towerData['floors'])
                ->map(fn (array $floor): int => (int) $floor['number'])
                ->sort()
                ->values()
                ->all();
            $expectedNumbers = $tower->floors
                ->pluck('number')
                ->map(fn (mixed $number): int => (int) $number)
                ->sort()
                ->values()
                ->all();

            if ($payloadNumbers !== $expectedNumbers) {
                throw ValidationException::withMessages([
                    'towers' => 'Unit grid must include every floor of each tower.',
                ]);
            }

            $codes = collect($towerData['floors'])
                ->flatMap(fn (array $floor) => collect($floor['units'])->pluck('code'))
                ->map(fn (mixed $code): string => (string) $code);

            if ($codes->count() !== $codes->unique()->count()) {
                throw ValidationException::withMessages([
                    'towers' => 'Unit codes must be unique within a tower.',
                ]);
            }

            foreach ($towerData['floors'] as $floorIndex => $floorData) {
                $this->assertFloorUnitCount($floorData, $towerIndex, $floorIndex);
            }
        }

        $missingTowers = $building->towers->pluck('id')->diff($seenTowerIds);

        if ($missingTowers->isNotEmpty()) {
            throw ValidationException::withMessages([
                'towers' => 'Unit grid must include every tower of the building.',
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $floorData
     */
    private function assertFloorUnitCount(array $floorData, int $towerIndex, int $floorIndex): void
    {
        $kind = $this->floorKind($floorData);
        $count = count($floorData['units'] ?? []);

        if ($kind === FloorKind::Hall) {
            return;
        }

        if ($count < 1) {
            throw ValidationException::withMessages([
                "towers.{$towerIndex}.floors.{$floorIndex}.units" => 'Este pavimento precisa de ao menos uma unidade.',
            ]);
        }
    }

    /**
     * @return Collection<int, Unit>
     */
    private function lockedUnits(Building $building): Collection
    {
        return $building->units()
            ->where(function ($query): void {
                $query->where('status', UnitStatus::Sold)
                    ->orWhereHas('reservation');
            })
            ->get();
    }

    /**
     * @param  Collection<int, Unit>  $locked
     * @param  list<array<string, mixed>>  $towers
     */
    private function assertLockedUnitsKept(Collection $locked, array $towers): void
    {
        if ($locked->isEmpty()) {
            return;
        }

        $placed = [];

        foreach ($towers as $tower) {
            foreach ($tower['floors'] as $floor) {
                foreach ($floor['units'] as $unit) {
                    $placed[(string) $tower['id'].'|'.(int) $floor['number'].'|'.(string) $unit['code']] = true;
                }
            }
        }

        foreach ($locked as $unit) {
            $key = (string) $unit->tower_id.'|'.(int) $unit->floor.'|'.$unit->code;

            if (! isset($placed[$key])) {
                throw ValidationException::withMessages([
                    'towers' => "A unidade {$unit->code} está em venda ou vendida e não pode ser alterada.",
                ]);
            }
        }
    }

    private function buildingCategory(Building $building): BuildingCategory
    {
        $category = $building->category;

        if ($category instanceof BuildingCategory) {
            return $category;
        }

        return BuildingCategory::from((string) $category);
    }

    /**
     * @param  array<string, mixed>  $floorData
     */
    private function floorKind(array $floorData): FloorKind
    {
        $kind = $floorData['kind'];

        return $kind instanceof FloorKind ? $kind : FloorKind::from((string) $kind);
    }

    private function floorKindMessage(int $number): string
    {
        if ($number === 0) {
            return 'O pavimento 0 deve ser o hall.';
        }

        if ($number < 0) {
            return 'O subsolo deve ter finalidade garagem.';
        }

        return 'A finalidade não é permitida neste pavimento para a categoria do empreendimento.';
    }
}
