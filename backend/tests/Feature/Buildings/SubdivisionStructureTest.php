<?php

/**
 * @see REQ-FORMA-006
 * @see REQ-FORMA-008
 * @see REQ-FORMA-009
 * @see REQ-FORMA-010
 * @see REQ-FORMA-011
 * @see REQ-FORMA-012
 * @see REQ-FORMA-013
 * @see REQ-FORMA-015
 * @see REQ-FORMA-017
 * @see REQ-FORMA-018
 */

use App\Enums\BuildingForm;
use App\Enums\ReservationStatus;
use App\Models\Building;
use App\Models\Reservation;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function makeSubdivision(): Building
{
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    return Building::factory()->for($tenant)->create([
        'form' => BuildingForm::Subdivision,
        'name' => 'Loteamento das Palmeiras',
    ]);
}

/**
 * @param  array<string, mixed>  $extra
 * @return array<string, mixed>
 */
function lotPayload(string $code, array $extra = []): array
{
    return array_merge([
        'code' => $code,
        'area_m2' => 360,
        'frontage_m' => 12,
        'rear_m' => 12,
        'left_side_m' => 30,
        'right_side_m' => 30,
        'corner' => false,
        'price' => 250000,
        'status' => 'available',
    ], $extra);
}

it('stores a single block and a double block with positions from the array order', function () {
    $building = makeSubdivision();

    $response = $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [
            [
                'name' => 'Quadra A',
                'layout' => 'single',
                'lots' => [
                    lotPayload('1', ['corner' => true]),
                    lotPayload('2'),
                ],
            ],
            [
                'name' => 'Quadra B',
                'layout' => 'double',
                'lots' => [
                    lotPayload('10'),
                    lotPayload('11'),
                    lotPayload('12'),
                ],
            ],
        ],
    ])->assertOk()
        ->assertJsonPath('blocks.0.layout', 'single')
        ->assertJsonPath('blocks.0.lots.0.grid_column', 1)
        ->assertJsonPath('blocks.0.lots.0.sort_order', 0)
        ->assertJsonPath('blocks.0.lots.0.corner', true)
        ->assertJsonPath('blocks.0.lots.0.locked', false)
        ->assertJsonPath('blocks.0.lots.1.sort_order', 1)
        ->assertJsonPath('blocks.1.layout', 'double')
        ->assertJsonPath('blocks.1.lots.0.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.0.sort_order', 0)
        ->assertJsonPath('blocks.1.lots.1.grid_column', 2)
        ->assertJsonPath('blocks.1.lots.1.sort_order', 0)
        ->assertJsonPath('blocks.1.lots.2.grid_column', 1)
        ->assertJsonPath('blocks.1.lots.2.sort_order', 1);

    $lot = Unit::query()->where('code', '1')->firstOrFail();

    expect($lot->tower_id)->toBeNull()
        ->and($lot->block_id)->not->toBeNull()
        ->and($lot->price)->toBe('250000.00')
        ->and($lot->price_base)->toBe('250000.00')
        ->and($lot->area_m2)->toBe('360.00')
        ->and($lot->private_area_m2)->toBe('360.00')
        ->and($lot->plot->frontage_m)->toBe('12.00')
        ->and($lot->plot->rear_m)->toBe('12.00')
        ->and($lot->plot->left_side_m)->toBe('30.00')
        ->and($lot->plot->right_side_m)->toBe('30.00')
        ->and($lot->plot->corner)->toBeTrue()
        ->and($lot->house)->toBeNull();

    $this->getJson("/api/builder/buildings/{$building->id}/lots")
        ->assertOk()
        ->assertJsonPath('blocks.0.lots.0.id', $response->json('blocks.0.lots.0.id'));
});

it('appends a lot and removes a free lot without moving a locked lot', function () {
    $building = makeSubdivision();

    $saved = $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [lotPayload('1'), lotPayload('2'), lotPayload('3')],
        ]],
    ])->assertOk();

    $blockId = $saved->json('blocks.0.id');
    $lots = $saved->json('blocks.0.lots');
    Unit::query()->whereKey($lots[1]['id'])->update(['status' => 'sold']);
    $lots[1]['status'] = 'sold';
    $lots[1]['locked'] = true;

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'id' => $blockId,
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [$lots[0], $lots[1], $lots[2], lotPayload('4')],
        ]],
    ])->assertOk()
        ->assertJsonPath('blocks.0.lots.1.sort_order', 1)
        ->assertJsonPath('blocks.0.lots.1.locked', true)
        ->assertJsonPath('blocks.0.lots.3.code', '4');

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'id' => $blockId,
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [$lots[0], $lots[1]],
        ]],
    ])->assertOk()
        ->assertJsonCount(2, 'blocks.0.lots')
        ->assertJsonPath('blocks.0.lots.1.code', '2');

    expect(Unit::query()->where('code', '3')->exists())->toBeFalse()
        ->and(Unit::query()->where('code', '4')->exists())->toBeFalse();
});

it('rejects editing, moving or removing a lot with a cancelled reservation', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);

    Sanctum::actingAs($user);

    $saved = $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [lotPayload('1'), lotPayload('2')],
        ]],
    ])->assertOk();

    $blockId = $saved->json('blocks.0.id');
    $lots = $saved->json('blocks.0.lots');

    Reservation::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $lots[0]['id'],
        'status' => ReservationStatus::Cancelled,
    ]);

    $edited = $lots;
    $edited[0]['price'] = 10;

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'id' => $blockId,
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => $edited,
        ]],
    ])->assertUnprocessable();

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'id' => $blockId,
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [$lots[1], $lots[0]],
        ]],
    ])->assertUnprocessable();

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'id' => $blockId,
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [$lots[1]],
        ]],
    ])->assertUnprocessable();

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [],
    ])->assertUnprocessable();

    expect(Unit::query()->whereKey($lots[0]['id'])->exists())->toBeTrue();
});

it('rejects a layout change after the block has lots and a duplicated code', function () {
    $building = makeSubdivision();

    $saved = $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [lotPayload('1')],
        ]],
    ])->assertOk();

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'id' => $saved->json('blocks.0.id'),
            'name' => 'Quadra A',
            'layout' => 'double',
            'lots' => $saved->json('blocks.0.lots'),
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('blocks.0.layout');

    $this->putJson("/api/builder/buildings/{$building->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra B',
            'layout' => 'single',
            'lots' => [lotPayload('1'), lotPayload('1')],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('blocks.0.lots.1.code');
});

it('rejects lots on a vertical building and a house section on a subdivision', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $vertical = Building::factory()->for($tenant)->create();
    $subdivision = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$vertical->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [lotPayload('1')],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('form');

    $this->putJson("/api/builder/buildings/{$subdivision->id}/lots", [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [lotPayload('1', ['house' => ['category' => 'house']])],
        ]],
    ])->assertUnprocessable()->assertJsonValidationErrors('blocks.0.lots.0.house');
});

it('requires a builder of the same tenant to replace lots', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);
    $payload = [
        'blocks' => [[
            'name' => 'Quadra A',
            'layout' => 'single',
            'lots' => [lotPayload('1')],
        ]],
    ];

    $this->putJson("/api/builder/buildings/{$building->id}/lots", $payload)->assertUnauthorized();

    Sanctum::actingAs(User::factory()->broker()->for($tenant)->create());

    $this->putJson("/api/builder/buildings/{$building->id}/lots", $payload)->assertForbidden();

    $other = User::factory()->builder()->withBuilderPermissions()->for(Tenant::factory())->create();

    Sanctum::actingAs($other);

    $this->putJson("/api/builder/buildings/{$building->id}/lots", $payload)->assertNotFound();
});
