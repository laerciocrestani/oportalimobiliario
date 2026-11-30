<?php

/**
 * @see REQ-WIZ-004
 * @see REQ-WZR-002
 * @see REQ-WZR-003
 * @see REQ-PAV-001
 * @see REQ-PAV-003
 * @see REQ-PAV-004
 * @see REQ-PAV-005
 * @see REQ-PAV-007
 */
use App\Enums\BuildingCategory;
use App\Enums\FloorKind;
use App\Enums\ReservationStatus;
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

it('replaces towers and floors on a draft building', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 1,
    ]);
    Tower::factory()->for($tenant)->for($building)->create(['name' => 'Antiga']);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre A', 'floors_count' => 3],
            ['name' => 'Torre B', 'floors_count' => 2],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('wizard_step', 2)
        ->assertJsonCount(2, 'towers')
        ->assertJsonPath('towers.0.name', 'Torre A')
        ->assertJsonPath('towers.0.floors_count', 3)
        ->assertJsonCount(4, 'towers.0.floors')
        ->assertJsonPath('towers.0.floors.0.number', 0)
        ->assertJsonPath('towers.0.floors.0.kind', 'hall')
        ->assertJsonPath('towers.0.floors.1.number', 2)
        ->assertJsonPath('towers.0.floors.1.kind', 'residential')
        ->assertJsonPath('towers.0.floors.2.number', 3)
        ->assertJsonPath('towers.0.floors.3.number', 4)
        ->assertJsonPath('towers.1.name', 'Torre B')
        ->assertJsonPath('towers.1.floors_count', 2)
        ->assertJsonCount(3, 'towers.1.floors')
        ->assertJsonPath('towers.1.floors.0.number', 0)
        ->assertJsonPath('towers.1.floors.0.kind', 'hall')
        ->assertJsonPath('towers.1.floors.2.number', 3);

    expect(Tower::query()->where('building_id', $building->id)->count())->toBe(2)
        ->and(Floor::query()->count())->toBe(7)
        ->and(Tower::query()->where('name', 'Antiga')->exists())->toBeFalse();
});

it('replaces structure on a published building without a sale', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->published()->create();

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre A', 'floors_count' => 2],
        ],
    ])->assertOk()
        ->assertJsonPath('towers.0.name', 'Torre A');
});

it('rejects structure replace when a unit is sold', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->published()->create();
    Unit::factory()->for($tenant)->for($building)->create(['status' => UnitStatus::Sold]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre A', 'floors_count' => 2],
        ],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);
});

it('keeps a referenced tower and appends a new one', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->published()->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'status' => UnitStatus::Sold,
        'code' => '101',
        'floor' => 2,
    ]);
    $tower = Tower::query()->findOrFail($unit->tower_id);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'id' => $tower->id,
                'name' => 'Torre A',
                'floors' => [
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => (int) $unit->floor, 'kind' => 'residential'],
                ],
            ],
            [
                'name' => 'Torre B',
                'floors' => [
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential'],
                ],
            ],
        ],
    ])->assertOk()
        ->assertJsonCount(2, 'towers');

    expect($unit->fresh()->tower_id)->toBe($tower->id)
        ->and(Tower::query()->where('building_id', $building->id)->where('name', 'Torre B')->exists())->toBeTrue();
});

it('rejects dropping a tower when a cancelled reservation still references a unit', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->published()->create();
    $unit = Unit::factory()->for($tenant)->for($building)->create(['code' => '202']);
    Reservation::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $unit->id,
        'status' => ReservationStatus::Cancelled,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre Nova', 'floors_count' => 1],
        ],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);

    expect(Unit::query()->whereKey($unit->id)->exists())->toBeTrue();
});

it('validates structure payload', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => '', 'floors_count' => 0],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.name', 'towers.0.floors_count']);
});

it('requires authentication to replace structure', function () {
    $building = Building::factory()->create();

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre A', 'floors_count' => 1],
        ],
    ])->assertUnauthorized();
});

it('denies structure replace to non builder', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();

    Sanctum::actingAs(User::factory()->admin()->create());

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre A', 'floors_count' => 1],
        ],
    ])->assertForbidden();
});

it('replaces structure with ground floor, garage basements and reference floor', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 1,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'reference_floor' => 2,
                'floors' => [
                    ['number' => -2, 'kind' => 'garage'],
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential'],
                    ['number' => 3, 'kind' => 'residential', 'unit_type' => 'penthouse'],
                ],
            ],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('wizard_step', 2)
        ->assertJsonPath('towers.0.name', 'Torre A')
        ->assertJsonPath('towers.0.floors_count', 2)
        ->assertJsonPath('towers.0.reference_floor', 2)
        ->assertJsonCount(5, 'towers.0.floors')
        ->assertJsonPath('towers.0.floors.0.number', -2)
        ->assertJsonPath('towers.0.floors.0.kind', 'garage')
        ->assertJsonPath('towers.0.floors.2.number', 0)
        ->assertJsonPath('towers.0.floors.2.kind', 'hall')
        ->assertJsonPath('towers.0.floors.3.number', 2)
        ->assertJsonPath('towers.0.floors.3.kind', 'residential')
        ->assertJsonPath('towers.0.floors.4.unit_type', 'penthouse');

    $tower = Tower::query()->where('building_id', $building->id)->first();

    expect($tower)->not->toBeNull()
        ->and($tower->floors_count)->toBe(2)
        ->and($tower->reference_floor)->toBe(2)
        ->and(Floor::query()->where('tower_id', $tower->id)->where('number', -1)->first()?->kind)->toBe(FloorKind::Garage)
        ->and(Floor::query()->where('tower_id', $tower->id)->where('number', 0)->first()?->kind)->toBe(FloorKind::Hall);
});

it('rejects duplicate floor numbers in a tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => 1, 'kind' => 'residential'],
                    ['number' => 1, 'kind' => 'residential'],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors.1.number']);
});

it('accepts a garage floor above the hall', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -2, 'kind' => 'garage'],
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'garage'],
                ],
            ],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('towers.0.floors.0.kind', 'garage')
        ->assertJsonPath('towers.0.floors.1.kind', 'garage')
        ->assertJsonPath('towers.0.floors.2.kind', 'hall')
        ->assertJsonPath('towers.0.floors.2.number', 0)
        ->assertJsonPath('towers.0.floors.3.number', 2)
        ->assertJsonPath('towers.0.floors.3.kind', 'garage');
});

it('rejects an invalid explicit floor plan', function (array $floors, string $error) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'category' => BuildingCategory::Residential,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => $floors,
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors([$error]);

    expect(Floor::query()->where('tower_id', Tower::query()->where('building_id', $building->id)->value('id'))->count())->toBe(0);
})->with([
    'without hall' => [
        [
            ['number' => 2, 'kind' => 'residential'],
        ],
        'towers.0.floors',
    ],
    'two halls' => [
        [
            ['number' => 0, 'kind' => 'hall'],
            ['number' => 2, 'kind' => 'hall'],
        ],
        'towers.0.floors.1.kind',
    ],
    'number 1' => [
        [
            ['number' => 0, 'kind' => 'hall'],
            ['number' => 1, 'kind' => 'residential'],
        ],
        'towers.0.floors.1.number',
    ],
    'residential basement' => [
        [
            ['number' => -1, 'kind' => 'residential'],
            ['number' => 0, 'kind' => 'hall'],
        ],
        'towers.0.floors.0.kind',
    ],
    'commercial kind on a residential building' => [
        [
            ['number' => 0, 'kind' => 'hall'],
            ['number' => 2, 'kind' => 'commercial'],
        ],
        'towers.0.floors.1.kind',
    ],
]);

it('rejects removing the hall from an existing tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential'],
                ],
            ],
        ],
    ])->assertOk();

    $tower = Tower::query()->where('building_id', $building->id)->firstOrFail();

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'id' => $tower->id,
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 2, 'kind' => 'residential'],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors']);

    expect(Floor::query()->where('tower_id', $tower->id)->where('number', 0)->first()?->kind)->toBe(FloorKind::Hall);
});

it('persists garage floor numbers as stock on the same tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [-1, 0]],
                    ['number' => 3, 'kind' => 'residential', 'garage_floor_numbers' => [-1]],
                ],
            ],
        ],
    ])->assertOk();

    $tower = Tower::query()->where('building_id', $building->id)->firstOrFail();
    $consumer = Floor::query()->where('tower_id', $tower->id)->where('number', 2)->firstOrFail();
    $upper = Floor::query()->where('tower_id', $tower->id)->where('number', 3)->firstOrFail();

    $sourceNumbers = FloorGarageStock::query()
        ->where('floor_id', $consumer->id)
        ->with('garageFloor')
        ->get()
        ->map(fn (FloorGarageStock $stock): int => (int) $stock->garageFloor->number)
        ->sort()
        ->values()
        ->all();

    expect($sourceNumbers)->toBe([-1, 0])
        ->and(FloorGarageStock::query()->where('floor_id', $upper->id)->count())->toBe(1);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'id' => $tower->id,
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [0]],
                    ['number' => 3, 'kind' => 'residential', 'garage_floor_numbers' => [-1]],
                ],
            ],
        ],
    ])->assertOk();

    $remaining = FloorGarageStock::query()
        ->where('floor_id', $consumer->id)
        ->with('garageFloor')
        ->get();

    expect($remaining)->toHaveCount(1)
        ->and((int) $remaining->first()->garageFloor->number)->toBe(0)
        ->and(FloorGarageStock::query()->where('floor_id', $upper->id)->count())->toBe(1);
});

it('lets the hall list itself as a garage source', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => 0, 'kind' => 'hall', 'garage_floor_numbers' => [0]],
                    ['number' => 2, 'kind' => 'residential'],
                ],
            ],
        ],
    ])->assertOk();

    $hall = Floor::query()->where('number', 0)->where('kind', FloorKind::Hall)->firstOrFail();
    $stock = FloorGarageStock::query()->where('floor_id', $hall->id)->firstOrFail();

    expect($stock->garage_floor_id)->toBe($hall->id);
});

it('rejects a garage floor that lists garage sources', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage', 'garage_floor_numbers' => [0]],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential'],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);

    expect(FloorGarageStock::query()->count())->toBe(0);
});

it('rejects a garage source from another tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential'],
                ],
            ],
            [
                'name' => 'Torre B',
                'floors' => [
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [-1]],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);

    expect(FloorGarageStock::query()->count())->toBe(0)
        ->and(Tower::query()->where('building_id', $building->id)->count())->toBe(0);
});

it('rejects a residential floor as a garage source', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential'],
                    ['number' => 3, 'kind' => 'residential', 'garage_floor_numbers' => [2]],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);

    expect(FloorGarageStock::query()->count())->toBe(0);
});

it('rejects removing a garage source still restricted by a unit', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [-1, 0]],
                ],
            ],
        ],
    ])->assertOk();

    $tower = Tower::query()->where('building_id', $building->id)->firstOrFail();
    $consumer = Floor::query()->where('tower_id', $tower->id)->where('number', 2)->firstOrFail();
    $source = Floor::query()->where('tower_id', $tower->id)->where('number', -1)->firstOrFail();

    $unit = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $consumer->id,
        'floor' => 2,
        'garage_floor_id' => $source->id,
        'code' => '201',
    ]);

    expect(FloorGarageStock::query()->where('floor_id', $consumer->id)->count())->toBe(2);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'id' => $tower->id,
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [0]],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);

    expect(FloorGarageStock::query()->where('floor_id', $consumer->id)->count())->toBe(2)
        ->and($unit->fresh()->garage_floor_id)->toBe($source->id);
});

it('rejects removing a garage source that still has an assigned spot', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [-1]],
                ],
            ],
        ],
    ])->assertOk();

    $tower = Tower::query()->where('building_id', $building->id)->firstOrFail();
    $consumer = Floor::query()->where('tower_id', $tower->id)->where('number', 2)->firstOrFail();
    $source = Floor::query()->where('tower_id', $tower->id)->where('number', -1)->firstOrFail();

    $habitable = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $consumer->id,
        'floor' => 2,
        'role' => UnitRole::Habitable,
        'code' => '201',
    ]);
    $garage = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $source->id,
        'floor' => null,
        'role' => UnitRole::Garage,
        'code' => 'S1-01',
    ]);
    UnitGarageAssignment::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $habitable->id,
        'garage_unit_id' => $garage->id,
    ]);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'id' => $tower->id,
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => []],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);

    expect(FloorGarageStock::query()->where('floor_id', $consumer->id)->count())->toBe(1)
        ->and(UnitGarageAssignment::query()->where('garage_unit_id', $garage->id)->exists())->toBeTrue();
});

it('rejects duplicate garage floor numbers in one list', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [-1, -1]],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors.2.garage_floor_numbers']);
});

it('rejects a reference floor that does not exist in the tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            [
                'name' => 'Torre A',
                'reference_floor' => 5,
                'floors' => [
                    ['number' => 0, 'kind' => 'hall'],
                    ['number' => 2, 'kind' => 'residential'],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.reference_floor']);
});

it('isolates structure replace between tenants', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();
    $alphaUser = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();
    $building = Building::factory()->for($beta)->create(['published' => false]);

    Sanctum::actingAs($alphaUser);

    $this->putJson("/api/builder/buildings/{$building->id}/structure", [
        'towers' => [
            ['name' => 'Torre A', 'floors_count' => 1],
        ],
    ])->assertNotFound();
});
