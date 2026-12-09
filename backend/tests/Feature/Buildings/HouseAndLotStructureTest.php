<?php

/**
 * @see REQ-FORMA-006
 * @see REQ-FORMA-014
 * @see REQ-FORMA-015
 * @see REQ-FORMA-016
 * @see REQ-FORMA-017
 * @see REQ-FORMA-018
 */

use App\Enums\BuildingForm;
use App\Enums\ReservationStatus;
use App\Enums\UnitRole;
use App\Models\Building;
use App\Models\Reservation;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function makeHouseAndLot(): Building
{
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    return Building::factory()->for($tenant)->create([
        'form' => BuildingForm::SemiDetached,
        'name' => 'Casas do Parque',
    ]);
}

/**
 * @param  array<string, mixed>  $extra
 * @param  array<string, mixed>  $house
 * @return array<string, mixed>
 */
function houseLotPayload(string $code, array $extra = [], array $house = []): array
{
    return array_merge([
        'code' => $code,
        'area_m2' => 360,
        'frontage_m' => 12,
        'rear_m' => 12,
        'left_side_m' => 30,
        'right_side_m' => 30,
        'corner' => false,
        'price' => 480000,
        'status' => 'available',
        'house' => array_merge([
            'category' => 'semi_detached',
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

it('stores the house on every lot and does not create garage stock', function () {
    $building = makeHouseAndLot();

    $this->putJson("/api/builder/buildings/{$building->id}/houses", [
        'blocks' => [
            [
                'name' => 'Quadra A',
                'layout' => 'single',
                'lots' => [houseLotPayload('1')],
            ],
            [
                'name' => 'Quadra B',
                'layout' => 'double',
                'lots' => [
                    houseLotPayload('10', [], ['category' => 'house', 'parking_spaces' => 1]),
                    houseLotPayload('11', [], ['category' => 'two_story']),
                    houseLotPayload('12'),
                ],
            ],
        ],
    ])->assertOk()
        ->assertJsonMissingPath('blocks.0.lots.0.house.category')
        ->assertJsonPath('blocks.0.lots.0.house.parking_spaces', 2)
        ->assertJsonPath('blocks.0.lots.0.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.0.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.1.grid_column', 2)
        ->assertJsonPath('blocks.1.lots.1.sort_order', 0)
        ->assertJsonPath('blocks.1.lots.2.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.2.sort_order', 1);

    $lot = Unit::query()->where('code', '1')->firstOrFail();

    expect($lot->role)->toBe(UnitRole::Habitable)
        ->and($lot->tower_id)->toBeNull()
        ->and($lot->price)->toBe('480000.00')
        ->and($lot->area_m2)->toBe('360.00')
        ->and($lot->house->parking_spaces)->toBe(2)
        ->and($lot->house->built_area_m2)->toBe('92.00')
        ->and($building->units()->where('role', UnitRole::Garage)->exists())->toBeFalse()
        ->and($building->units()->count())->toBe(4);

    $this->getJson("/api/builder/buildings/{$building->id}/houses")
        ->assertOk()
        ->assertJsonPath('blocks.0.lots.0.house.bedrooms', 3);
});

it('stores a lot when the current screen still sends a category', function () {
    $building = makeHouseAndLot();
    $payload = houseLotPayload('1');
    unset($payload['house']['category']);

    $this->putJson("/api/builder/buildings/{$building->id}/houses", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [$payload, houseLotPayload('2', [], ['category' => 'not-a-category'])],
        ]],
    ])->assertOk()
        ->assertJsonMissingPath('blocks.0.lots.0.house.category')
        ->assertJsonMissingPath('blocks.0.lots.1.house.category')
        ->assertJsonPath('blocks.0.lots.1.house.bedrooms', 3);

    expect(Unit::query()->where('code', '2')->firstOrFail()->house)->not->toBeNull();
});

it('rejects a house change on a lot with a cancelled reservation', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);

    Sanctum::actingAs($user);

    $saved = $this->putJson("/api/builder/buildings/{$building->id}/houses", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1'), houseLotPayload('2')],
        ]],
    ])->assertOk();

    $lots = $saved->json('blocks.0.lots');

    Reservation::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $lots[0]['id'],
        'status' => ReservationStatus::Cancelled,
    ]);

    $edited = $lots;
    $edited[0]['house']['bedrooms'] = 1;

    $this->putJson("/api/builder/buildings/{$building->id}/houses", [
        'blocks' => [[
            'id' => $saved->json('blocks.0.id'),
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => $edited,
        ]],
    ])->assertUnprocessable();

    expect(Unit::query()->whereKey($lots[0]['id'])->firstOrFail()->house->bedrooms)->toBe(3);
});

it('rejects a lot without a house, a third parking space, and the wrong form', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $houses = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);
    $subdivision = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);
    $vertical = Building::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $withoutHouse = houseLotPayload('1');
    unset($withoutHouse['house']);

    $this->putJson("/api/builder/buildings/{$houses->id}/houses", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [$withoutHouse],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('blocks.0.lots.0.house');

    $this->putJson("/api/builder/buildings/{$houses->id}/houses", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1', [], ['parking_spaces' => 3])],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('blocks.0.lots.0.house.parking_spaces');

    $this->putJson("/api/builder/buildings/{$subdivision->id}/houses", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1')],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    $this->putJson("/api/builder/buildings/{$vertical->id}/houses", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1')],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    $this->putJson("/api/builder/buildings/{$houses->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [[
                'code' => '1',
                'area_m2' => 360,
                'price' => 480000,
                'status' => 'available',
            ]],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('form');
});

it('requires a builder of the same tenant to replace houses', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);
    $payload = [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1')],
        ]],
    ];

    $this->putJson("/api/builder/buildings/{$building->id}/houses", $payload)->assertUnauthorized();

    Sanctum::actingAs(User::factory()->broker()->for($tenant)->create());

    $this->putJson("/api/builder/buildings/{$building->id}/houses", $payload)->assertForbidden();

    Sanctum::actingAs(User::factory()->builder()->withBuilderPermissions()->for(Tenant::factory())->create());

    $this->putJson("/api/builder/buildings/{$building->id}/houses", $payload)->assertNotFound();
});
