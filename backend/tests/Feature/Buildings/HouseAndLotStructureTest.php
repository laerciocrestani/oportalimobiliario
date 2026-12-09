<?php

/**
 * @see REQ-FORMA-006
 * @see REQ-FORMA-014
 * @see REQ-FORMA-015
 * @see REQ-FORMA-016
 * @see REQ-FORMA-017
 * @see REQ-FORMA-018
 * @see REQ-TIPO-005
 * @see REQ-TIPO-006
 * @see REQ-TIPO-009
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

function makeHouseAndLot(BuildingForm $form = BuildingForm::SemiDetached): Building
{
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    return Building::factory()->for($tenant)->create([
        'form' => $form,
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

it('stores the house on every lot and does not create garage stock', function (BuildingForm $form, string $path) {
    $building = makeHouseAndLot($form);

    $this->putJson("/api/builder/buildings/{$building->id}/{$path}", [
        'blocks' => [
            [
                'name' => 'Quadra A',
                'layout' => 'single',
                'lots' => [houseLotPayload('1')],
            ],
            [
                'name' => 'Quadra B',
                'layout' => 'single',
                'lots' => [
                    houseLotPayload('10', [], ['parking_spaces' => 1]),
                    houseLotPayload('11'),
                    houseLotPayload('12'),
                ],
            ],
        ],
    ])->assertOk()
        ->assertJsonMissingPath('blocks.0.lots.0.house.category')
        ->assertJsonPath('blocks.0.lots.0.house.parking_spaces', 2)
        ->assertJsonPath('blocks.0.lots.0.grid_column', 1)
        ->assertJsonPath('blocks.1.layout', 'single')
        ->assertJsonPath('blocks.1.lots.0.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.0.sort_order', 0)
        ->assertJsonPath('blocks.1.lots.1.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.1.sort_order', 1)
        ->assertJsonPath('blocks.1.lots.2.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.2.sort_order', 2);

    $lot = Unit::query()->where('code', '1')->firstOrFail();

    expect($lot->role)->toBe(UnitRole::Habitable)
        ->and($lot->tower_id)->toBeNull()
        ->and($lot->price)->toBe('480000.00')
        ->and($lot->area_m2)->toBe('360.00')
        ->and($lot->house->parking_spaces)->toBe(2)
        ->and($lot->house->built_area_m2)->toBe('92.00')
        ->and($building->units()->where('role', UnitRole::Garage)->exists())->toBeFalse()
        ->and($building->units()->count())->toBe(4);

    $this->getJson("/api/builder/buildings/{$building->id}/{$path}")
        ->assertOk()
        ->assertJsonPath('blocks.0.lots.0.house.bedrooms', 3);
})->with([
    'sobrados' => [BuildingForm::Townhouse, 'townhouses'],
    'geminados' => [BuildingForm::SemiDetached, 'houses'],
]);

it('rejects a house category on the row', function (BuildingForm $form, string $path) {
    $building = makeHouseAndLot($form);

    $this->putJson("/api/builder/buildings/{$building->id}/{$path}", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [
                houseLotPayload('1'),
                houseLotPayload('2', [], ['category' => 'semi_detached']),
            ],
        ]],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors([
            'blocks.0.lots.1.house.category' => 'A categoria do lote não existe mais.',
        ]);

    expect($building->units()->exists())->toBeFalse();
})->with([
    'sobrados' => [BuildingForm::Townhouse, 'townhouses'],
    'geminados' => [BuildingForm::SemiDetached, 'houses'],
]);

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

it('rejects a second column and rewrites a stored one into a single file', function () {
    $building = makeHouseAndLot();
    $double = [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'double',
            'lots' => [houseLotPayload('1'), houseLotPayload('2')],
        ]],
    ];

    $this->putJson("/api/builder/buildings/{$building->id}/houses", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'double',
            'lots' => [houseLotPayload('1')],
        ]],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors('blocks.0.layout');

    $this->putJson("/api/builder/buildings/{$building->id}/houses", $double)
        ->assertUnprocessable()
        ->assertJsonValidationErrors([
            'blocks.0.layout' => 'Sobrados e geminados usam só a fileira.',
        ]);

    $townhouse = Building::factory()->for($building->tenant)->create(['form' => BuildingForm::Townhouse]);

    $this->putJson("/api/builder/buildings/{$townhouse->id}/townhouses", $double)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('blocks.0.layout');

    $block = Block::factory()->for($building->tenant)->for($building)->double()->create(['name' => 'Quadra A']);
    $lots = [];

    foreach ([['1', 1, 0], ['2', 2, 0]] as [$code, $column, $order]) {
        $unit = Unit::factory()->for($building->tenant)->for($building)->create([
            'block_id' => $block->id,
            'tower_id' => null,
            'code' => $code,
            'grid_column' => $column,
            'sort_order' => $order,
            'floor' => null,
        ]);
        $lots[] = houseLotPayload($code, ['id' => $unit->id]);
    }

    $this->putJson("/api/builder/buildings/{$building->id}/houses", [
        'blocks' => [[
            'id' => $block->id,
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => $lots,
        ]],
    ])->assertOk()
        ->assertJsonPath('blocks.0.layout', 'single')
        ->assertJsonPath('blocks.0.lots.0.id', $lots[0]['id'])
        ->assertJsonPath('blocks.0.lots.0.grid_column', 1)
        ->assertJsonPath('blocks.0.lots.0.sort_order', 0)
        ->assertJsonPath('blocks.0.lots.1.id', $lots[1]['id'])
        ->assertJsonPath('blocks.0.lots.1.grid_column', 1)
        ->assertJsonPath('blocks.0.lots.1.sort_order', 1);

    $subdivision = Building::factory()->for($building->tenant)->create(['form' => BuildingForm::Subdivision]);

    $this->putJson("/api/builder/buildings/{$subdivision->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'double',
            'lots' => [
                ['code' => '1', 'status' => 'available'],
                ['code' => '2', 'status' => 'available'],
            ],
        ]],
    ])->assertOk()
        ->assertJsonPath('blocks.0.layout', 'double')
        ->assertJsonPath('blocks.0.lots.1.grid_column', 2);
});

it('rejects fewer than two units and still reads that draft', function (BuildingForm $form, string $path) {
    $building = makeHouseAndLot($form);
    $block = Block::factory()->for($building->tenant)->for($building)->create([
        'name' => 'Quadra A',
        'layout' => BlockLayout::Single,
    ]);
    Unit::factory()->for($building->tenant)->for($building)->create([
        'block_id' => $block->id,
        'tower_id' => null,
        'code' => '1',
        'floor' => null,
    ]);

    $this->getJson("/api/builder/buildings/{$building->id}/{$path}")
        ->assertOk()
        ->assertJsonCount(1, 'blocks.0.lots');

    $this->putJson("/api/builder/buildings/{$building->id}/{$path}", [
        'blocks' => [[
            'id' => $block->id,
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1')],
        ]],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors([
            'blocks' => 'Sobrados e geminados precisam de pelo menos duas unidades.',
        ]);

    expect($building->units()->count())->toBe(1);
})->with([
    'sobrados' => [BuildingForm::Townhouse, 'townhouses'],
    'geminados' => [BuildingForm::SemiDetached, 'houses'],
]);

it('refuses casa, the swapped row and a tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $house = Building::factory()->for($tenant)->create(['form' => BuildingForm::House]);
    $townhouse = Building::factory()->for($tenant)->create(['form' => BuildingForm::Townhouse]);
    $semi = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);
    $withTower = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);

    Sanctum::actingAs($user);
    Tower::factory()->for($tenant)->for($withTower)->create();

    $payload = [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1'), houseLotPayload('2')],
        ]],
    ];

    $this->putJson("/api/builder/buildings/{$house->id}/houses", $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
    $this->getJson("/api/builder/buildings/{$house->id}/houses")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
    $this->putJson("/api/builder/buildings/{$house->id}/townhouses", $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
    $this->getJson("/api/builder/buildings/{$house->id}/townhouses")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');

    $this->putJson("/api/builder/buildings/{$townhouse->id}/houses", $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
    $this->getJson("/api/builder/buildings/{$townhouse->id}/houses")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
    $this->putJson("/api/builder/buildings/{$semi->id}/townhouses", $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
    $this->getJson("/api/builder/buildings/{$semi->id}/townhouses")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');

    $this->putJson("/api/builder/buildings/{$withTower->id}/houses", $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');
    $this->getJson("/api/builder/buildings/{$withTower->id}/houses")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('form');

    expect($house->units()->exists())->toBeFalse()
        ->and($townhouse->units()->exists())->toBeFalse()
        ->and($semi->units()->exists())->toBeFalse();
});

it('publishes a row only after two units are stored', function (string $form, string $path) {
    $building = makeHouseAndLot(BuildingForm::from($form));

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'published' => true,
    ])->assertUnprocessable()->assertJsonValidationErrors([
        'published' => 'Sobrados e geminados só publicam com pelo menos duas unidades.',
    ]);

    expect($building->fresh()->published)->toBeFalse();

    $this->postJson('/api/builder/buildings', [
        'name' => 'Fileira publicada cedo',
        'form' => $form,
        'published' => true,
    ])->assertUnprocessable()->assertJsonValidationErrors('published');

    $this->putJson("/api/builder/buildings/{$building->id}/{$path}", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [houseLotPayload('1'), houseLotPayload('2')],
        ]],
    ])->assertOk();

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'published' => true,
    ])->assertOk()->assertJsonPath('published', true);
})->with([
    'sobrados' => ['townhouse', 'townhouses'],
    'geminados' => ['semi_detached', 'houses'],
]);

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
    $this->putJson("/api/builder/buildings/{$building->id}/townhouses", $payload)->assertUnauthorized();

    Sanctum::actingAs(User::factory()->broker()->for($tenant)->create());

    $this->putJson("/api/builder/buildings/{$building->id}/houses", $payload)->assertForbidden();
    $this->putJson("/api/builder/buildings/{$building->id}/townhouses", $payload)->assertForbidden();

    Sanctum::actingAs(User::factory()->builder()->withBuilderPermissions()->for(Tenant::factory())->create());

    $this->putJson("/api/builder/buildings/{$building->id}/houses", $payload)->assertNotFound();
    $this->putJson("/api/builder/buildings/{$building->id}/townhouses", $payload)->assertNotFound();
});
