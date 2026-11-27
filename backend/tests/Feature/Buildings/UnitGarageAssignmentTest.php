<?php

/**
 * @see REQ-PAV-008
 * @see REQ-PAV-012
 */

use App\Enums\FloorKind;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Building;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\Reservation;
use App\Models\Tenant;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

/**
 * @return array{tenant: Tenant, user: User, unit: Unit, basement: Floor, spotA: Unit, spotB: Unit}
 */
function makeAssignedGaragePair(): array
{
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => true]);
    $tower = Tower::factory()->for($tenant)->for($building)->create([
        'name' => 'Torre A',
        'floors_count' => 1,
    ]);
    $basement = Floor::factory()->for($tower)->create([
        'number' => -1,
        'kind' => FloorKind::Garage,
    ]);
    $residential = Floor::factory()->for($tower)->create([
        'number' => 2,
        'kind' => FloorKind::Residential,
    ]);

    FloorGarageStock::factory()->create([
        'floor_id' => $residential->id,
        'garage_floor_id' => $basement->id,
    ]);

    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $residential->id,
        'floor' => 2,
        'code' => '201',
        'role' => UnitRole::Habitable,
        'no_garage' => false,
        'garage_floor_id' => null,
    ]);
    $spotA = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $basement->id,
        'floor' => -1,
        'code' => 'S1-01',
        'role' => UnitRole::Garage,
        'status' => UnitStatus::Available,
    ]);
    $spotB = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $basement->id,
        'floor' => -1,
        'code' => 'S1-02',
        'role' => UnitRole::Garage,
        'status' => UnitStatus::Available,
    ]);

    UnitGarageAssignment::factory()->create([
        'unit_id' => $unit->id,
        'garage_unit_id' => $spotA->id,
    ]);

    return [
        'tenant' => $tenant,
        'user' => $user,
        'unit' => $unit,
        'basement' => $basement,
        'spotA' => $spotA,
        'spotB' => $spotB,
    ];
}

it('replaces assigned spots, the floor restriction and the no-garage flag', function () {
    ['user' => $user, 'unit' => $unit, 'basement' => $basement, 'spotA' => $spotA, 'spotB' => $spotB] = makeAssignedGaragePair();

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => false,
        'garage_floor_id' => $basement->id,
        'garage_unit_ids' => [$spotB->id],
    ])
        ->assertOk()
        ->assertJsonPath('no_garage', false)
        ->assertJsonPath('garage_floor_id', $basement->id);

    expect(UnitGarageAssignment::query()->where('garage_unit_id', $spotA->id)->exists())->toBeFalse()
        ->and(UnitGarageAssignment::query()->where('unit_id', $unit->id)->where('garage_unit_id', $spotB->id)->exists())->toBeTrue()
        ->and($unit->fresh()->garage_floor_id)->toBe($basement->id)
        ->and($unit->fresh()->no_garage)->toBeFalse();

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => true,
        'garage_floor_id' => null,
        'garage_unit_ids' => [],
    ])
        ->assertOk()
        ->assertJsonPath('no_garage', true)
        ->assertJsonPath('garage_floor_id', null);

    expect($unit->fresh()->no_garage)->toBeTrue()
        ->and($unit->fresh()->garage_floor_id)->toBeNull()
        ->and(UnitGarageAssignment::query()->where('unit_id', $unit->id)->exists())->toBeFalse()
        ->and(Unit::query()->whereKey($spotB->id)->exists())->toBeTrue();
});

it('unlinks an available assigned spot omitted from garage_unit_ids', function () {
    ['user' => $user, 'unit' => $unit, 'spotA' => $spotA, 'spotB' => $spotB] = makeAssignedGaragePair();

    UnitGarageAssignment::factory()->create([
        'unit_id' => $unit->id,
        'garage_unit_id' => $spotB->id,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => false,
        'garage_floor_id' => null,
        'garage_unit_ids' => [$spotB->id],
    ])->assertOk();

    expect(UnitGarageAssignment::query()->where('garage_unit_id', $spotA->id)->exists())->toBeFalse()
        ->and(UnitGarageAssignment::query()->where('garage_unit_id', $spotB->id)->exists())->toBeTrue()
        ->and($spotA->fresh()->status)->toBe(UnitStatus::Available);
});

it('rejects unlinking a garage spot that is reserved or sold', function (UnitStatus $status) {
    ['user' => $user, 'unit' => $unit, 'spotA' => $spotA] = makeAssignedGaragePair();
    $spotA->update(['status' => $status]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => false,
        'garage_floor_id' => null,
        'garage_unit_ids' => [],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['garage_unit_ids'])
        ->assertJsonPath(
            'errors.garage_unit_ids.0',
            'Não é possível desvincular uma vaga que não está disponível ou que está em uma reserva.',
        );

    expect(UnitGarageAssignment::query()->where('garage_unit_id', $spotA->id)->exists())->toBeTrue()
        ->and($spotA->fresh()->status)->toBe($status);
})->with([
    'reserved' => UnitStatus::Reserved,
    'sold' => UnitStatus::Sold,
]);

it('rejects unlinking a garage spot that is on a reservation', function () {
    ['tenant' => $tenant, 'user' => $user, 'unit' => $unit, 'spotA' => $spotA] = makeAssignedGaragePair();

    $reservation = Reservation::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $unit->id,
    ]);
    $reservation->garageUnits()->attach($spotA->id, ['tenant_id' => $tenant->id]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => false,
        'garage_floor_id' => null,
        'garage_unit_ids' => [],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['garage_unit_ids']);

    expect(UnitGarageAssignment::query()->where('garage_unit_id', $spotA->id)->exists())->toBeTrue()
        ->and($spotA->fresh()->status)->toBe(UnitStatus::Available);
});

it('requires authentication to update unit garage assignment', function () {
    ['unit' => $unit] = makeAssignedGaragePair();

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => true,
        'garage_floor_id' => null,
        'garage_unit_ids' => [],
    ])->assertUnauthorized();
});

it('denies unit garage assignment to a non builder', function () {
    ['unit' => $unit] = makeAssignedGaragePair();

    Sanctum::actingAs(User::factory()->admin()->create());

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => true,
        'garage_floor_id' => null,
        'garage_unit_ids' => [],
    ])->assertForbidden();
});

it('hides another tenant unit when updating garage assignment', function () {
    ['unit' => $unit, 'spotA' => $spotA] = makeAssignedGaragePair();
    $alpha = Tenant::factory()->create();
    $alphaUser = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();

    Sanctum::actingAs($alphaUser);

    $this->putJson("/api/builder/units/{$unit->id}/garage", [
        'no_garage' => true,
        'garage_floor_id' => null,
        'garage_unit_ids' => [],
    ])->assertNotFound();

    expect(UnitGarageAssignment::query()->where('garage_unit_id', $spotA->id)->exists())->toBeTrue()
        ->and($unit->fresh()->no_garage)->toBeFalse();
});
