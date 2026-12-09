<?php

/**
 * @see REQ-TIPO-003
 * @see REQ-TIPO-004
 */

use App\Enums\BlockLayout;
use App\Enums\BuildingForm;
use App\Enums\ReservationStatus;
use App\Enums\UnitRole;
use App\Models\Block;
use App\Models\Building;
use App\Models\Reservation;
use App\Models\Tenant;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function makeHouseBuilding(): Building
{
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    return Building::factory()->for($tenant)->create([
        'form' => BuildingForm::House,
        'name' => 'Casa do Lago',
        'published' => false,
    ]);
}

/**
 * @param  array<string, mixed>  $extra
 * @param  array<string, mixed>  $house
 * @return array<string, mixed>
 */
function houseSheet(array $extra = [], array $house = []): array
{
    return array_merge([
        'code' => '1',
        'area_m2' => 360,
        'frontage_m' => 12,
        'rear_m' => 30,
        'left_side_m' => 30,
        'right_side_m' => 30,
        'corner' => false,
        'price' => 480000,
        'status' => 'available',
        'house' => array_merge([
            'category' => 'house',
            'built_area_m2' => 92,
            'bedrooms' => 3,
            'suites' => 1,
            'bathrooms' => 2,
            'powder_rooms' => 1,
            'balconies' => 1,
            'parking_spaces' => 2,
            'solar_position' => 'north',
            'sun_period' => 'morning',
            'ceiling_type' => 'plaster',
            'opening_type' => 'aluminum',
            'flooring_type' => 'porcelain',
        ], $house),
    ], $extra);
}

it('stores one house unit and hides the internal block', function () {
    $building = makeHouseBuilding();

    $saved = $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())
        ->assertOk()
        ->assertJsonMissingPath('blocks')
        ->assertJsonMissingPath('unit.house.category')
        ->assertJsonPath('unit.code', '1')
        ->assertJsonPath('unit.house.bedrooms', 3)
        ->assertJsonPath('unit.house.parking_spaces', 2)
        ->assertJsonPath('unit.locked', false);

    $unitId = $saved->json('unit.id');

    $this->getJson("/api/builder/buildings/{$building->id}/house")
        ->assertOk()
        ->assertJsonMissingPath('blocks')
        ->assertJsonPath('unit.id', $unitId)
        ->assertJsonPath('unit.area_m2', '360.00');

    $unit = Unit::query()->findOrFail($unitId);

    expect($unit->role)->toBe(UnitRole::Habitable)
        ->and($unit->tower_id)->toBeNull()
        ->and($unit->block_id)->not->toBeNull()
        ->and($unit->grid_column)->toBe(1)
        ->and($unit->price)->toBe('480000.00')
        ->and($unit->house->bedrooms)->toBe(3)
        ->and($unit->plot->area_m2)->toBe('360.00')
        ->and($building->blocks()->count())->toBe(1)
        ->and($building->blocks()->first()->layout)->toBe(BlockLayout::Single)
        ->and($building->units()->count())->toBe(1)
        ->and($building->units()->where('role', UnitRole::Garage)->exists())->toBeFalse();

    $updated = $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet([
        'code' => '1',
    ], [
        'bedrooms' => 4,
    ]))->assertOk()->json('unit.id');

    expect($updated)->toBe($unitId)
        ->and($building->units()->count())->toBe(1)
        ->and($building->blocks()->count())->toBe(1)
        ->and(Unit::query()->findOrFail($unitId)->house->bedrooms)->toBe(4);
});

it('reads an empty house without a block list', function () {
    $building = makeHouseBuilding();

    $this->getJson("/api/builder/buildings/{$building->id}/house")
        ->assertOk()
        ->assertJsonPath('unit', null)
        ->assertJsonMissingPath('blocks');
});

it('rejects a second unit, a tower or an extra block', function () {
    $building = makeHouseBuilding();
    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())->assertOk();

    $blockId = $building->blocks()->value('id');

    Unit::factory()->for($building->tenant)->for($building)->create([
        'tower_id' => null,
        'block_id' => $blockId,
        'floor' => null,
        'code' => '2',
    ]);

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');

    expect($building->units()->count())->toBe(2);
});

it('rejects a tower on the house sheet', function () {
    $building = makeHouseBuilding();
    Tower::factory()->for($building->tenant)->for($building)->create();

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');

    expect($building->units()->count())->toBe(0)
        ->and($building->blocks()->count())->toBe(0);
});

it('rejects an extra block on the house sheet', function () {
    $building = makeHouseBuilding();
    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())->assertOk();
    Block::factory()->for($building->tenant)->for($building)->create(['name' => 'Quadra B']);

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet([], ['bedrooms' => 4]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');

    expect(Unit::query()->where('building_id', $building->id)->first()->house->bedrooms)->toBe(3)
        ->and($building->blocks()->count())->toBe(2);
});

it('refuses the house sheet on the other forms', function (BuildingForm $form) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => $form]);

    Sanctum::actingAs($user);

    $this->getJson("/api/builder/buildings/{$building->id}/house")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
})->with([
    'sobrados' => BuildingForm::Townhouse,
    'geminados' => BuildingForm::SemiDetached,
    'loteamento' => BuildingForm::Subdivision,
    'edifício' => BuildingForm::Vertical,
]);

it('keeps a locked house from changing', function () {
    $building = makeHouseBuilding();
    $saved = $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())->assertOk();

    Reservation::factory()->create([
        'tenant_id' => $building->tenant_id,
        'unit_id' => $saved->json('unit.id'),
        'status' => ReservationStatus::Cancelled,
    ]);

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet([], ['bedrooms' => 1]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('unit');

    expect(Unit::query()->findOrFail($saved->json('unit.id'))->house->bedrooms)->toBe(3);

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())
        ->assertOk()
        ->assertJsonPath('unit.locked', true)
        ->assertJsonPath('unit.house.bedrooms', 3);
});

it('publishes a house only after the unit is stored', function () {
    $building = makeHouseBuilding();

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'published' => true,
    ])->assertUnprocessable()->assertJsonValidationErrors('published');

    expect($building->fresh()->published)->toBeFalse();

    $this->postJson('/api/builder/buildings', [
        'name' => 'Casa publicada cedo',
        'form' => 'house',
        'published' => true,
    ])->assertUnprocessable()->assertJsonValidationErrors('published');

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())->assertOk();

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'published' => true,
    ])->assertOk()->assertJsonPath('published', true);
});

it('requires a builder of the same tenant to store the house', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::House]);

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())->assertUnauthorized();

    Sanctum::actingAs(User::factory()->broker()->for($tenant)->create());

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())->assertForbidden();

    Sanctum::actingAs(User::factory()->builder()->withBuilderPermissions()->for(Tenant::factory())->create());

    $this->putJson("/api/builder/buildings/{$building->id}/house", houseSheet())->assertNotFound();
});
