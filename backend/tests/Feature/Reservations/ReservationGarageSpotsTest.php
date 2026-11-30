<?php

/**
 * @see REQ-RGS-001
 * @see REQ-RGS-003
 * @see REQ-RGS-004
 * @see REQ-PAV-009
 * @see REQ-PAV-010
 * @see REQ-PAV-011
 * @see REQ-PAV-013
 */
use App\Enums\FloorKind;
use App\Enums\ReservationStatus;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Building;
use App\Models\BuildingAccess;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\Reservation;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use App\Models\User;
use App\Services\PreReservationService;
use App\Services\ReservationGarageService;
use Laravel\Sanctum\Sanctum;

function garageSpotFor(Building $building, Tenant $tenant, string $code = 'S1-01', UnitStatus $status = UnitStatus::Available): Unit
{
    return Unit::factory()
        ->for($tenant)
        ->for($building)
        ->garage($code)
        ->create([
            'status' => $status,
            'code' => $code,
            'price' => 45000,
            'price_base' => 45000,
            'private_area_m2' => 12.5,
        ]);
}

function stockForHabitable(Unit $unit, Unit ...$spots): void
{
    $floor = Floor::query()
        ->where('tower_id', $unit->tower_id)
        ->where('number', 2)
        ->first();

    if ($floor === null) {
        $floor = Floor::factory()->create([
            'tower_id' => $unit->tower_id,
            'number' => 2,
            'kind' => FloorKind::Residential,
        ]);
    }

    $unit->forceFill([
        'floor_id' => $floor->id,
        'floor' => 2,
    ])->save();

    collect($spots)
        ->pluck('floor_id')
        ->filter()
        ->unique()
        ->each(function (mixed $sourceId) use ($floor, $unit): void {
            FloorGarageStock::query()->firstOrCreate(
                [
                    'floor_id' => $floor->id,
                    'garage_floor_id' => $sourceId,
                ],
                [
                    'tenant_id' => $unit->tenant_id,
                ],
            );
        });
}

function moveGarageToFloor(Unit $spot, int $number): Unit
{
    $floor = Floor::factory()->create([
        'tower_id' => $spot->tower_id,
        'number' => $number,
        'kind' => FloorKind::Garage,
    ]);

    $spot->forceFill([
        'floor_id' => $floor->id,
        'floor' => $number,
        'role' => UnitRole::Garage,
    ])->save();

    return $spot->fresh();
}

function assignGarage(Unit $unit, Unit $garage): void
{
    UnitGarageAssignment::factory()->create([
        'tenant_id' => $unit->tenant_id,
        'unit_id' => $unit->id,
        'garage_unit_id' => $garage->id,
    ]);
}

function brokerReserving(Tenant $tenant, Building $building): User
{
    $broker = User::factory()->broker()->create();

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);
    Sanctum::actingAs($broker);

    return $broker;
}

it('creates pre-hold with optional garage spots', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garageA = garageSpotFor($building, $tenant, 'S1-01');
    $garageB = garageSpotFor($building, $tenant, 'S1-02');
    stockForHabitable($unit, $garageA, $garageB);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$garageA->id, $garageB->id],
    ])
        ->assertCreated()
        ->assertJsonPath('status', ReservationStatus::PreHold->value)
        ->assertJsonPath('garage_units.0.code', 'S1-01')
        ->assertJsonPath('garage_units.1.code', 'S1-02');

    expect($unit->fresh()->status)->toBe(UnitStatus::PreReserved)
        ->and($garageA->fresh()->status)->toBe(UnitStatus::PreReserved)
        ->and($garageB->fresh()->status)->toBe(UnitStatus::PreReserved)
        ->and(Reservation::query()->first()?->garageUnits()->count())->toBe(2);
});

it('creates pre-hold without garage spots', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', ['unit_id' => $unit->id])
        ->assertCreated()
        ->assertJsonPath('garage_units', []);
});

it('rejects a pre-hold when the unit or its floor is not sellable', function (array $unitAttributes, bool $blockFloor) {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'status' => UnitStatus::Available,
        ...$unitAttributes,
    ]);

    if ($blockFloor) {
        $floor = Floor::factory()->create([
            'tower_id' => $unit->tower_id,
            'number' => 4,
            'kind' => FloorKind::Residential,
            'not_sellable' => true,
        ]);
        $unit->forceFill([
            'floor_id' => $floor->id,
            'floor' => 4,
        ])->save();
    }

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', ['unit_id' => $unit->id])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Esta unidade não entra na comercialização.');
})->with([
    'unit' => [['not_sellable' => true], false],
    'floor' => [[], true],
]);

it('rejects a garage spot that is not sellable', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $garage = garageSpotFor($building, $tenant);
    $garage->update(['not_sellable' => true]);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', ['unit_id' => $garage->id])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Esta unidade não entra na comercialização.');
});

it('accepts an unassigned garage spot as the primary unit', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $garage = garageSpotFor($building, $tenant);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $garage->id,
        'garage_unit_ids' => [],
    ])
        ->assertCreated()
        ->assertJsonPath('unit_id', $garage->id)
        ->assertJsonPath('status', ReservationStatus::PreHold->value)
        ->assertJsonPath('garage_units', []);

    expect($garage->fresh()->status)->toBe(UnitStatus::PreReserved)
        ->and($garage->fresh()->isGarage())->toBeTrue();
});

it('rejects garage spot from another building', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $buildingA = Building::factory()->for($tenant)->create();
    $buildingB = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($buildingA)->create(['status' => UnitStatus::Available]);
    $local = garageSpotFor($buildingA, $tenant, 'S1-09');
    $garage = garageSpotFor($buildingB, $tenant);
    stockForHabitable($unit, $local);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $buildingA->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$garage->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'As vagas devem pertencer ao mesmo empreendimento da unidade.');
});

it('rejects occupied garage spot', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garage = garageSpotFor($building, $tenant, 'S1-01', UnitStatus::PreReserved);
    stockForHabitable($unit, $garage);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$garage->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Esta unidade acaba de ser pré-reservada por outro corretor.');
});

it('rejects non-garage unit as garage_unit_ids', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $other = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $stockSpot = garageSpotFor($building, $tenant, 'S1-09');
    stockForHabitable($unit, $stockSpot);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$other->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Somente unidades de garagem podem ser atreladas como vaga.');
});

it('releases garage spots when pre-hold is cancelled', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garage = garageSpotFor($building, $tenant);
    stockForHabitable($unit, $garage);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $response = $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$garage->id],
    ])->assertCreated();

    $reservationId = $response->json('id');

    $this->deleteJson("/api/broker/reservations/{$reservationId}/pre-hold")
        ->assertNoContent();

    expect($unit->fresh()->status)->toBe(UnitStatus::Available)
        ->and($garage->fresh()->status)->toBe(UnitStatus::Available)
        ->and(\Illuminate\Support\Facades\DB::table('reservation_garage_units')->count())->toBe(0);
});

it('releases garage spots when pre-hold expires', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::PreReserved]);
    $garage = garageSpotFor($building, $tenant, 'S1-01', UnitStatus::PreReserved);

    $reservation = Reservation::factory()->preHold()->expired()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $unit->id,
        'broker_id' => $broker->id,
    ]);
    $reservation->garageUnits()->attach($garage->id, ['tenant_id' => $tenant->id]);

    $count = app(PreReservationService::class)->expireDuePreHolds();

    expect($count)->toBe(1)
        ->and($unit->fresh()->status)->toBe(UnitStatus::Available)
        ->and($garage->fresh()->status)->toBe(UnitStatus::Available)
        ->and(\Illuminate\Support\Facades\DB::table('reservation_garage_units')->count())->toBe(0);
});

it('exposes floor_kind on broker unit listing', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garage = garageSpotFor($building, $tenant);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $response = $this->getJson('/api/broker/units')->assertOk();

    $codes = collect($response->json())->keyBy('code');

    expect($codes[$unit->code]['floor_kind'] ?? null)->toBeNull()
        ->and($codes[$unit->code]['is_garage'])->toBeFalse()
        ->and($codes[$unit->code]['no_garage'])->toBeFalse()
        ->and($codes[$unit->code]['garage_floor_id'])->toBeNull()
        ->and($codes[$unit->code]['assigned_garage_units'])->toBe([])
        ->and($codes[$garage->code]['floor_kind'])->toBe('garage')
        ->and($codes[$garage->code]['is_garage'])->toBeTrue()
        ->and($codes[$garage->code]['no_garage'])->toBeFalse()
        ->and($codes[$garage->code]['assigned_garage_units'])->toBe([]);
});

it('includes the selected garage on the broker unit reservation', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::PreReserved]);
    $garage = garageSpotFor($building, $tenant, 'S1-01', UnitStatus::PreReserved);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    $reservation = Reservation::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $unit->id,
        'broker_id' => $broker->id,
        'status' => ReservationStatus::ProposalDraft,
        'draft_expires_at' => now()->addMinutes(20),
        'client_id' => null,
    ]);
    $reservation->garageUnits()->attach($garage->id, ['tenant_id' => $tenant->id]);

    Sanctum::actingAs($broker);

    $listed = collect($this->getJson('/api/broker/units')->assertOk()->json())->keyBy('code');

    expect($listed[$unit->code]['reservation']['garage_units'][0]['code'])->toBe('S1-01');
});

it('rejects a reservation when the unit has no price', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'status' => UnitStatus::Available,
        'price' => null,
        'price_base' => null,
    ]);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->postJson('/api/broker/reservations/pre-hold', ['unit_id' => $unit->id])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Unidade sem preço não pode ser reservada.');

    expect($unit->fresh()->status)->toBe(UnitStatus::Available);
});

it('rejects garage spots when the unit is marked without a garage', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'status' => UnitStatus::Available,
        'no_garage' => true,
    ]);
    $garage = garageSpotFor($building, $tenant);
    stockForHabitable($unit, $garage);
    brokerReserving($tenant, $building);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$garage->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Unidade sem vaga não aceita garagem na reserva.');

    expect($garage->fresh()->status)->toBe(UnitStatus::Available)
        ->and(Reservation::query()->count())->toBe(0)
        ->and(UnitGarageAssignment::query()->count())->toBe(0);
});

it('accepts a free garage of the building when the floor has no stock', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garage = garageSpotFor($building, $tenant);
    brokerReserving($tenant, $building);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$garage->id],
    ])
        ->assertCreated()
        ->assertJsonPath('garage_units.0.code', 'S1-01');

    expect($garage->fresh()->status)->toBe(UnitStatus::PreReserved);
});

it('keeps the assigned spot when it is omitted and accepts an extra free spot', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $assigned = garageSpotFor($building, $tenant, 'S1-01');
    $extra = garageSpotFor($building, $tenant, 'S1-02');
    stockForHabitable($unit, $assigned, $extra);
    assignGarage($unit, $assigned);
    brokerReserving($tenant, $building);

    $response = $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$extra->id],
    ])->assertCreated();

    $codes = collect($response->json('garage_units'))->pluck('code')->sort()->values()->all();

    expect($codes)->toBe(['S1-01', 'S1-02'])
        ->and($assigned->fresh()->status)->toBe(UnitStatus::PreReserved)
        ->and($extra->fresh()->status)->toBe(UnitStatus::PreReserved)
        ->and(UnitGarageAssignment::query()->where('garage_unit_id', $assigned->id)->count())->toBe(1);
});

it('rejects an extra spot outside the floor stock', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $inStock = garageSpotFor($building, $tenant, 'S1-01');
    $outside = moveGarageToFloor(garageSpotFor($building, $tenant, 'S2-01'), -2);
    stockForHabitable($unit, $inStock);
    brokerReserving($tenant, $building);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$outside->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'A vaga precisa pertencer ao estoque deste pavimento.');
});

it('rejects an extra spot assigned to another unit', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $other = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garage = garageSpotFor($building, $tenant);
    stockForHabitable($unit, $garage);
    assignGarage($other, $garage);
    brokerReserving($tenant, $building);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$garage->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Esta vaga já está presa a outra unidade.');
});

it('rejects an extra spot outside the unit garage floor', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $restricted = garageSpotFor($building, $tenant, 'S1-01');
    $otherFloor = moveGarageToFloor(garageSpotFor($building, $tenant, 'S2-01'), -2);
    stockForHabitable($unit, $restricted, $otherFloor);
    $unit->update(['garage_floor_id' => $restricted->floor_id]);
    brokerReserving($tenant, $building);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
        'garage_unit_ids' => [$otherFloor->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'A vaga precisa pertencer ao pavimento de garagem restrito da unidade.');
});

it('rejects an assigned garage spot as the primary unit', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garage = garageSpotFor($building, $tenant);
    assignGarage($unit, $garage);
    brokerReserving($tenant, $building);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $garage->id,
        'garage_unit_ids' => [],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Esta vaga está presa a uma unidade e não pode ser vendida sozinha.');

    expect($garage->fresh()->status)->toBe(UnitStatus::Available);
});

it('rejects listing the garage primary as its own garage spot', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $garage = garageSpotFor($building, $tenant);
    brokerReserving($tenant, $building);

    $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $garage->id,
        'garage_unit_ids' => [$garage->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'A unidade principal não pode ser listada como vaga.');

    expect($garage->fresh()->status)->toBe(UnitStatus::Available);
});

it('keeps the assignment row when the pre-hold is cancelled', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $garage = garageSpotFor($building, $tenant, 'S1-01');
    stockForHabitable($unit, $garage);
    assignGarage($unit, $garage);
    brokerReserving($tenant, $building);

    $reservationId = $this->postJson('/api/broker/reservations/pre-hold', [
        'unit_id' => $unit->id,
    ])
        ->assertCreated()
        ->assertJsonPath('garage_units.0.code', 'S1-01')
        ->json('id');

    $this->deleteJson("/api/broker/reservations/{$reservationId}/pre-hold")
        ->assertNoContent();

    expect($unit->fresh()->status)->toBe(UnitStatus::Available)
        ->and($garage->fresh()->status)->toBe(UnitStatus::Available)
        ->and(UnitGarageAssignment::query()->where('unit_id', $unit->id)->where('garage_unit_id', $garage->id)->count())->toBe(1)
        ->and(\Illuminate\Support\Facades\DB::table('reservation_garage_units')->count())->toBe(0)
        ->and(app(ReservationGarageService::class)->allowedGarageIds($unit->fresh()))->not->toContain((string) $garage->id);
});

it('lists only free spots from the allowed garage stock', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Available]);
    $service = app(ReservationGarageService::class);

    expect($service->allowedGarageIds($unit))->toBe([]);

    $assigned = garageSpotFor($building, $tenant, 'S1-01');
    $free = garageSpotFor($building, $tenant, 'S1-02');
    $taken = garageSpotFor($building, $tenant, 'S1-03', UnitStatus::PreReserved);
    stockForHabitable($unit, $assigned, $free, $taken);
    assignGarage($unit, $assigned);

    expect($service->allowedGarageIds($unit->fresh()))->toBe([(string) $free->id]);

    $otherFloor = moveGarageToFloor(garageSpotFor($building, $tenant, 'S2-01'), -2);
    FloorGarageStock::factory()->create([
        'tenant_id' => $unit->tenant_id,
        'floor_id' => $unit->fresh()->floor_id,
        'garage_floor_id' => $otherFloor->floor_id,
    ]);
    $unit->update(['garage_floor_id' => $otherFloor->floor_id]);

    expect($service->allowedGarageIds($unit->fresh()))->toBe([(string) $otherFloor->id]);

    $unit->update(['no_garage' => true, 'garage_floor_id' => null]);

    expect($service->allowedGarageIds($unit->fresh()))->toBe([]);
});

it('exposes assigned garage units on the broker unit payload', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'status' => UnitStatus::Available,
        'code' => '201',
    ]);
    $garage = garageSpotFor($building, $tenant, 'S1-01');
    stockForHabitable($unit, $garage);
    assignGarage($unit, $garage);
    $unit->update(['garage_floor_id' => $garage->floor_id]);
    brokerReserving($tenant, $building);

    $listed = collect($this->getJson('/api/broker/units')->assertOk()->json())->keyBy('code');

    expect($listed['201']['is_garage'])->toBeFalse()
        ->and($listed['201']['no_garage'])->toBeFalse()
        ->and($listed['201']['garage_floor_id'])->toBe($garage->floor_id)
        ->and($listed['201']['garage_stock_floor_ids'])->toBe([(string) $garage->floor_id])
        ->and($listed['201']['assigned_garage_units'])->toBe([
            ['id' => (string) $garage->id, 'code' => 'S1-01'],
        ])
        ->and($listed['201'])->toHaveKey('floor_kind')
        ->and($listed['S1-01']['is_garage'])->toBeTrue();
});
