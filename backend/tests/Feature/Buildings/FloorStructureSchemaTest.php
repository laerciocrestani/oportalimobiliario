<?php

/**
 * @see REQ-PAV-002
 * @see REQ-PAV-007
 * @see REQ-PAV-008
 * @see REQ-PAV-013
 */
use App\Enums\FloorKind;
use App\Enums\UnitRole;
use App\Models\Building;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\Tenant;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use App\Support\FloorRoleBackfill;
use Illuminate\Database\QueryException;

it('creates a habitable unit by default', function () {
    $unit = Unit::factory()->create();

    expect($unit->role)->toBe(UnitRole::Habitable)
        ->and($unit->no_garage)->toBeFalse()
        ->and($unit->isGarage())->toBeFalse()
        ->and($unit->fresh()->role)->toBe(UnitRole::Habitable)
        ->and($unit->fresh()->no_garage)->toBeFalse();

    $legacy = new Unit;
    $legacy->setRawAttributes([]);

    expect($legacy->isGarage())->toBeFalse();
});

it('treats a garage role as garage even on a hall floor', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    $hall = Floor::factory()->for($tower)->create([
        'number' => 0,
        'kind' => FloorKind::Hall,
    ]);

    $unit = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'floor_id' => $hall->id,
        'role' => UnitRole::Garage,
        'code' => 'V01',
    ]);

    $unit->load('floorRecord');

    expect($unit->isGarage())->toBeTrue()
        ->and($unit->floorRecord?->kind)->toBe(FloorKind::Hall);
});

it('backfills garage role only for units sitting on a garage floor', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    $garageFloor = Floor::factory()->for($tower)->garage()->create([
        'number' => -1,
    ]);
    $residentialFloor = Floor::factory()->for($tower)->create([
        'number' => 2,
    ]);

    $onGarage = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'floor_id' => $garageFloor->id,
        'role' => UnitRole::Habitable,
        'code' => 'S1-01',
    ]);
    $onResidential = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'floor_id' => $residentialFloor->id,
        'role' => UnitRole::Habitable,
        'code' => '201',
    ]);
    $withoutFloor = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'floor_id' => null,
        'role' => UnitRole::Habitable,
        'code' => '301',
    ]);

    FloorRoleBackfill::run();

    expect($onGarage->fresh()->role)->toBe(UnitRole::Garage)
        ->and($onResidential->fresh()->role)->toBe(UnitRole::Habitable)
        ->and($withoutFloor->fresh()->role)->toBe(UnitRole::Habitable);
});

it('rejects a duplicate floor and garage floor stock pair', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    $consumer = Floor::factory()->for($tower)->create([
        'number' => 2,
    ]);
    $source = Floor::factory()->for($tower)->garage()->create([
        'number' => -1,
    ]);
    $otherSource = Floor::factory()->for($tower)->garage()->create([
        'number' => -2,
    ]);

    FloorGarageStock::factory()->create([
        'tenant_id' => $tenant->id,
        'floor_id' => $consumer->id,
        'garage_floor_id' => $source->id,
    ]);
    FloorGarageStock::factory()->create([
        'tenant_id' => $tenant->id,
        'floor_id' => $consumer->id,
        'garage_floor_id' => $otherSource->id,
    ]);

    expect(fn () => FloorGarageStock::factory()->create([
        'tenant_id' => $tenant->id,
        'floor_id' => $consumer->id,
        'garage_floor_id' => $source->id,
    ]))->toThrow(QueryException::class);
});

it('rejects a garage unit assigned twice', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    $habitable = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'code' => '201',
        'role' => UnitRole::Habitable,
    ]);
    $otherHabitable = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'code' => '202',
        'role' => UnitRole::Habitable,
    ]);
    $garage = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'code' => 'V01',
        'role' => UnitRole::Garage,
    ]);
    $otherGarage = Unit::factory()->for($tenant)->for($building)->for($tower)->create([
        'code' => 'V02',
        'role' => UnitRole::Garage,
    ]);

    UnitGarageAssignment::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $habitable->id,
        'garage_unit_id' => $garage->id,
    ]);
    UnitGarageAssignment::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $habitable->id,
        'garage_unit_id' => $otherGarage->id,
    ]);

    expect(fn () => UnitGarageAssignment::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $otherHabitable->id,
        'garage_unit_id' => $garage->id,
    ]))->toThrow(QueryException::class);
});
