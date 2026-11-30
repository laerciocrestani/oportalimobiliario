<?php

use App\Enums\FloorKind;
use App\Enums\UnitStatus;
use App\Models\Building;
use App\Models\BuildingAccess;
use App\Models\Floor;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('lists units on a not-sellable floor so the broker can still see the pavimento', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'code' => '301',
        'status' => UnitStatus::Available,
        'floor' => 3,
    ]);

    $floor = Floor::factory()->create([
        'tower_id' => $unit->tower_id,
        'number' => 3,
        'kind' => FloorKind::Residential,
        'not_sellable' => true,
    ]);

    $unit->forceFill([
        'floor_id' => $floor->id,
        'floor' => 3,
    ])->save();

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->getJson('/api/broker/units')
        ->assertOk()
        ->assertJsonFragment([
            'code' => '301',
            'floor_not_sellable' => true,
            'not_sellable' => true,
        ]);
});
