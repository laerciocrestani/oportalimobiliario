<?php

/**
 * @see REQ-FORMA-001
 * @see REQ-FORMA-002
 * @see REQ-FORMA-003
 * @see REQ-FORMA-004
 * @see REQ-FORMA-005
 */

use App\Enums\BuildingForm;
use App\Models\Block;
use App\Models\Building;
use App\Models\Tenant;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\UnitHouse;
use App\Models\UnitPlot;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

it('stores vertical when the form is omitted', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Residencial Aurora',
    ])
        ->assertCreated()
        ->assertJsonPath('form', 'vertical');
});

it('stores subdivision, house, townhouse and semi detached forms', function (string $form) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Novo',
        'form' => $form,
    ])
        ->assertCreated()
        ->assertJsonPath('form', $form);

    expect(Building::query()->where('name', 'Novo')->firstOrFail()->form)->toBe(BuildingForm::from($form));
})->with([
    'loteamento' => 'subdivision',
    'casa' => 'house',
    'sobrados' => 'townhouse',
    'geminados' => 'semi_detached',
]);

it('stores letters as the block naming when it is omitted', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Casas do Parque',
        'form' => 'semi_detached',
    ])
        ->assertCreated()
        ->assertJsonPath('block_naming', 'letters');
});

it('stores a numeric block naming', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => 'semi_detached']);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'block_naming' => 'numbers',
    ])
        ->assertOk()
        ->assertJsonPath('block_naming', 'numbers');
});

it('rejects an unknown block naming', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Casas do Parque',
        'form' => 'semi_detached',
        'block_naming' => 'roman',
    ])->assertUnprocessable()->assertJsonValidationErrors('block_naming');
});

it('rejects an unknown form', function (string $form) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Novo',
        'form' => $form,
    ])->assertUnprocessable()->assertJsonValidationErrors('form');
})->with(['loteamento', 'house_and_lot']);

it('changes the form while the building has no tower and no block', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'form' => 'subdivision',
    ])
        ->assertOk()
        ->assertJsonPath('form', 'subdivision');
});

it('keeps the form when the building already has a tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    Tower::factory()->for($tenant)->for($building)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'form' => 'subdivision',
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    expect($building->refresh()->form)->toBe(BuildingForm::Vertical);
});

it('keeps the form when the building already has a unit', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    DB::table('units')->insert([
        'id' => (string) Str::uuid(),
        'tenant_id' => $tenant->id,
        'building_id' => $building->id,
        'code' => '1',
        'role' => 'habitable',
        'status' => 'available',
        'no_garage' => false,
        'not_sellable' => false,
        'sort_order' => 0,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'form' => 'subdivision',
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    expect($building->refresh()->form)->toBe(BuildingForm::Vertical)
        ->and($building->towers()->exists())->toBeFalse()
        ->and($building->blocks()->exists())->toBeFalse()
        ->and($building->units()->exists())->toBeTrue();
});

it('keeps the form when the building already has a block', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);
    Block::factory()->for($tenant)->for($building)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'form' => 'vertical',
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    expect($building->refresh()->form)->toBe(BuildingForm::Subdivision);
});

it('rejects towers on a subdivision', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre A', 'floors_count' => 2],
        ],
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    $this->postJson("/api/builder/buildings/{$building->id}/towers", [
        'name' => 'Torre A',
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    expect($building->towers()->count())->toBe(0);
});

it('rejects an apartment unit on a house and lot building', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);
    $tower = Tower::factory()->for($tenant)->for($building)->create();

    Sanctum::actingAs($user);

    $this->postJson("/api/builder/buildings/{$building->id}/units", [
        'tower_id' => $tower->id,
        'code' => '101',
    ])->assertUnprocessable()->assertJsonValidationErrors('form');
});

it('stores a lot with its plot and house beside the unit', function () {
    $tenant = Tenant::factory()->create();
    $block = Block::factory()->for($tenant)->create([
        'name' => 'Quadra A',
        'building_id' => Building::factory()->for($tenant)->create([
            'form' => BuildingForm::SemiDetached,
        ])->id,
    ]);
    $unit = Unit::factory()->for($tenant)->create([
        'building_id' => $block->building_id,
        'block_id' => $block->id,
        'tower_id' => null,
        'grid_column' => 1,
        'code' => '1',
        'floor' => null,
    ]);

    UnitPlot::factory()->for($tenant)->for($unit)->create([
        'area_m2' => 360,
        'frontage_m' => 12,
        'rear_m' => 12,
        'left_side_m' => 30,
        'right_side_m' => 30,
        'corner' => true,
    ]);
    UnitHouse::factory()->for($tenant)->for($unit)->create([
        'parking_spaces' => 2,
    ]);

    $unit->refresh();

    expect($unit->tower_id)->toBeNull()
        ->and($unit->plot->corner)->toBeTrue()
        ->and($unit->plot->area_m2)->toEqual('360.00')
        ->and($unit->house->parking_spaces)->toBe(2)
        ->and(Schema::hasColumn('unit_houses', 'category'))->toBeFalse();
});
