<?php

use App\Enums\BuildingForm;
use App\Models\Building;
use App\Models\BuildingAccess;
use App\Models\Tenant;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('stores a delivery month on each tower and phrases the building', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $early = Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre A', 'sort_order' => 0]);
    $late = Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre B', 'sort_order' => 1]);
    Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre C', 'sort_order' => 2]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}/towers/{$early->id}", [
        'delivery_month' => '2026-03',
        'ready_to_move' => true,
    ])
        ->assertOk()
        ->assertJsonPath('delivery_month', '2026-03')
        ->assertJsonPath('ready_to_move', true)
        ->assertJsonPath('delivery_label', 'entregue em mar/2026');

    $this->patchJson("/api/builder/buildings/{$building->id}/towers/{$late->id}", [
        'delivery_month' => '2028-12',
        'ready_to_move' => false,
    ])->assertOk();

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonPath('0.delivery_label', 'entregue em mar/2026 · entrega dez/2028');

    $this->getJson("/api/builder/buildings/{$building->id}")
        ->assertOk()
        ->assertJsonPath('delivery_label', 'entregue em mar/2026 · entrega dez/2028')
        ->assertJsonPath('delivery_month', null);
});

it('keeps the tower month when the structure is saved again', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 1,
    ]);
    $tower = Tower::factory()->for($tenant)->for($building)->create([
        'name' => 'Torre A',
        'delivery_month' => '2027-12',
        'ready_to_move' => false,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['id' => $tower->id, 'name' => 'Torre A', 'floors_count' => 2],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('towers.0.delivery_month', '2027-12')
        ->assertJsonPath('towers.0.delivery_label', 'entrega dez/2027');
});

it('stores one delivery month on a subdivision', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'form' => BuildingForm::Subdivision,
        'published' => true,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'delivery_month' => '2027-06',
        'ready_to_move' => false,
    ])
        ->assertOk()
        ->assertJsonPath('delivery_month', '2027-06')
        ->assertJsonPath('delivery_label', 'entrega jun/2027');

    $this->getJson('/api/public/buildings')
        ->assertOk()
        ->assertJsonPath('0.delivery_label', 'entrega jun/2027');

    $this->getJson("/api/public/buildings/{$building->slug}")
        ->assertOk()
        ->assertJsonPath('delivery_label', 'entrega jun/2027');
});

it('rejects a building delivery date on a vertical building', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'delivery_month' => '2027-06',
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['delivery_month']);
});

it('rejects an invalid delivery month', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'delivery_month' => '2027-13',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['delivery_month']);
});

it('lets a building go live without a delivery month', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->published()->create([
        'form' => BuildingForm::Subdivision,
    ]);

    $this->getJson('/api/public/buildings')
        ->assertOk()
        ->assertJsonPath('0.id', $building->id)
        ->assertJsonPath('0.delivery_label', null);
});

it('does not let another tenant change the tower delivery', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();
    $building = Building::factory()->for($alpha)->create();
    $tower = Tower::factory()->for($alpha)->for($building)->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($beta)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}/towers/{$tower->id}", [
        'delivery_month' => '2027-06',
    ])->assertNotFound();
});

it('does not let a broker change the delivery', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);

    Sanctum::actingAs(User::factory()->broker()->create());

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'delivery_month' => '2027-06',
    ])->assertForbidden();
});

it('keeps the tower delivery phrase on the building towers only', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create([
        'delivery_month' => '2027-12',
        'ready_to_move' => false,
    ]);
    Unit::factory()->for($tenant)->for($building)->for($tower)->create();

    Sanctum::actingAs($user);

    $this->getJson("/api/builder/buildings/{$building->id}")
        ->assertOk()
        ->assertJsonPath('towers.0.delivery_label', 'entrega dez/2027')
        ->assertJsonMissingPath('units.0.tower.delivery_label');

    $this->getJson("/api/builder/buildings/{$building->id}/units")
        ->assertOk()
        ->assertJsonMissingPath('0.tower.delivery_label');
});

it('phrases a published building from towers with different months', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->published()->for($tenant)->create([
        'name' => 'Residencial Adjunto',
    ]);
    Tower::factory()->for($tenant)->for($building)->create([
        'name' => 'Torre A',
        'sort_order' => 0,
        'delivery_month' => '2027-06',
        'ready_to_move' => false,
    ]);
    Tower::factory()->for($tenant)->for($building)->create([
        'name' => 'Torre B',
        'sort_order' => 1,
        'delivery_month' => '2028-03',
        'ready_to_move' => false,
    ]);

    $phrase = 'entrega jun/2027 a mar/2028';

    $this->getJson('/api/public/buildings')
        ->assertOk()
        ->assertJsonPath('0.delivery_label', $phrase);

    $this->getJson("/api/public/buildings/{$building->slug}")
        ->assertOk()
        ->assertJsonPath('delivery_label', $phrase);
});

it('phrases the same tower months for the broker unit list', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->published()->for($tenant)->create();
    $early = Tower::factory()->for($tenant)->for($building)->create([
        'delivery_month' => '2027-06',
        'ready_to_move' => false,
    ]);
    Tower::factory()->for($tenant)->for($building)->create([
        'delivery_month' => '2028-03',
        'ready_to_move' => false,
    ]);
    Unit::factory()->for($tenant)->for($building)->for($early)->create(['code' => '101']);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);

    Sanctum::actingAs($broker);

    $this->getJson('/api/broker/units')
        ->assertOk()
        ->assertJsonPath('0.building.delivery_label', 'entrega jun/2027 a mar/2028');
});

it('drops the delivery phrase when the month is cleared', function (mixed $month) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create([
        'delivery_month' => '2027-06',
        'ready_to_move' => true,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}/towers/{$tower->id}", [
        'delivery_month' => $month,
    ])
        ->assertOk()
        ->assertJsonPath('delivery_month', null)
        ->assertJsonPath('ready_to_move', false)
        ->assertJsonPath('delivery_label', null);

    expect($tower->fresh()->ready_to_move)->toBeFalse();

    $this->getJson("/api/builder/buildings/{$building->id}")
        ->assertOk()
        ->assertJsonPath('delivery_label', null);
})->with([
    'empty string' => [''],
    'null' => [null],
]);

it('drops ready to move when a non-vertical building has no month', function (BuildingForm $form, mixed $month) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'form' => $form,
        'delivery_month' => '2027-06',
        'ready_to_move' => true,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'delivery_month' => $month,
        'ready_to_move' => true,
    ])
        ->assertOk()
        ->assertJsonPath('delivery_month', null)
        ->assertJsonPath('ready_to_move', false)
        ->assertJsonPath('delivery_label', null);

    expect($building->fresh()->ready_to_move)->toBeFalse();
})->with([
    'house and lot' => [BuildingForm::SemiDetached, null],
    'subdivision' => [BuildingForm::Subdivision, ''],
]);

it('clears the building delivery when the form becomes vertical', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->published()->for($tenant)->create([
        'form' => BuildingForm::Subdivision,
        'delivery_month' => '2027-06',
        'ready_to_move' => true,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'form' => 'vertical',
    ])
        ->assertOk()
        ->assertJsonPath('form', 'vertical')
        ->assertJsonPath('delivery_month', null)
        ->assertJsonPath('ready_to_move', false)
        ->assertJsonPath('delivery_label', null);

    $fresh = $building->fresh();

    expect($fresh->delivery_month)->toBeNull()
        ->and($fresh->ready_to_move)->toBeFalse();
});
