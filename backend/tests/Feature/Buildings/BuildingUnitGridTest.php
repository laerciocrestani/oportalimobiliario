<?php

/**
 * @see REQ-WIZ-005
 * @see REQ-WIZ-006
 * @see REQ-WIZ-007
 * @see REQ-WZR-006
 * @see REQ-WZR-007
 * @see REQ-PAV-002
 * @see REQ-PAV-008
 * @see REQ-PAV-009
 */
use App\Enums\FloorKind;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Amenity;
use App\Models\Building;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\Tenant;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function makeDraftTower(Tenant $tenant, Building $building, string $name, int $floorsCount): Tower
{
    $tower = Tower::factory()->for($tenant)->for($building)->create([
        'name' => $name,
        'floors_count' => $floorsCount,
    ]);

    Floor::factory()->for($tower)->create([
        'number' => 0,
        'kind' => FloorKind::Hall,
    ]);

    for ($offset = 0; $offset < $floorsCount; $offset++) {
        Floor::factory()->for($tower)->create([
            'number' => $offset + 2,
            'kind' => FloorKind::Residential,
        ]);
    }

    return $tower->fresh(['floors']) ?? $tower;
}

/**
 * @param  list<array{number: int, kind?: string, customized?: bool}>  $floors
 */
function makeDraftTowerFloors(Tenant $tenant, Building $building, string $name, array $floors): Tower
{
    $aboveGround = count(array_filter(
        $floors,
        fn (array $floor): bool => $floor['number'] >= 2,
    ));

    $tower = Tower::factory()->for($tenant)->for($building)->create([
        'name' => $name,
        'floors_count' => $aboveGround,
    ]);

    foreach ($floors as $floor) {
        Floor::factory()->for($tower)->create([
            'number' => $floor['number'],
            'kind' => $floor['kind'] ?? FloorKind::Residential,
            'customized' => $floor['customized'] ?? false,
        ]);
    }

    return $tower->fresh(['floors']) ?? $tower;
}

it('generates units from typical floor plan per tower', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 2,
        'category' => 'mixed',
    ]);
    $towerA = makeDraftTower($tenant, $building, 'Torre A', 2);
    $towerB = makeDraftTower($tenant, $building, 'Torre B', 1);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $towerA->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'commercial',
                        'units' => [
                            ['code' => '201', 'area_m2' => 72.5],
                            ['code' => '202', 'area_m2' => 85],
                            ['code' => '203', 'area_m2' => 85],
                        ],
                    ],
                    [
                        'number' => 3,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => '301', 'area_m2' => 72.5],
                            ['code' => '302', 'area_m2' => 85],
                            ['code' => '303', 'area_m2' => 85],
                            ['code' => '304', 'area_m2' => 90],
                        ],
                    ],
                ],
            ],
            [
                'id' => $towerB->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => '201'],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('wizard_step', 3)
        ->assertJsonPath('units_summary.total', 8)
        ->assertJsonCount(8, 'units')
        ->assertJsonPath('towers.0.floors.1.kind', 'commercial');

    expect((float) Unit::query()->where('tower_id', $towerA->id)->where('code', '201')->value('area_m2'))->toBe(72.5)
        ->and((float) Unit::query()->where('tower_id', $towerA->id)->where('code', '301')->value('area_m2'))->toBe(72.5)
        ->and(Unit::query()->where('tower_id', $towerA->id)->count())->toBe(7)
        ->and(Unit::query()->where('tower_id', $towerB->id)->pluck('code')->all())->toBe(['201'])
        ->and(Unit::query()->where('code', '201')->where('tower_id', $towerA->id)->value('floor_id'))
        ->not->toBeNull();
});

it('persists unit spec sheet and extra amenities without copying building amenities', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 2,
    ]);
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);
    $shared = Amenity::factory()->create(['slug' => 'piscina']);
    $extra = Amenity::factory()->create(['slug' => 'closet']);
    $building->amenities()->attach($shared);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            [
                                'code' => '201',
                                'area_m2' => 78.5,
                                'total_area_m2' => 92,
                                'bedrooms' => 2,
                                'bathrooms' => 2,
                                'suites' => 1,
                                'price_base' => 610000,
                                'price_competence' => '2026-07-01',
                                'property_position' => 'front',
                                'ceiling_type' => 'wood',
                                'amenity_ids' => [$shared->id, $extra->id],
                            ],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('units.0.bedrooms', 2)
        ->assertJsonPath('units.0.property_position', 'front')
        ->assertJsonPath('units.0.ceiling_type', 'wood')
        ->assertJsonPath('units.0.extra_amenities.0.slug', 'closet');

    $unit = Unit::query()->where('code', '201')->firstOrFail();

    expect((float) $unit->private_area_m2)->toBe(78.5)
        ->and((float) $unit->price_base)->toBe(610000.0)
        ->and($unit->amenities()->pluck('amenities.id')->all())->toBe([$extra->id]);
});

it('accepts a hall floor without units', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => 0, 'kind' => FloorKind::Hall->value],
        ['number' => 2, 'kind' => FloorKind::Residential->value],
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => '201'],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('towers.0.floors.0.kind', 'hall');

    expect(Floor::query()->where('tower_id', $tower->id)->where('number', 0)->first()?->kind)->toBe(FloorKind::Hall)
        ->and(Unit::query()->where('tower_id', $tower->id)->where('floor', 0)->count())->toBe(0)
        ->and(Unit::query()->where('tower_id', $tower->id)->pluck('code')->all())->toBe(['201']);
});

it('rejects a floor with zero units', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors.0.units']);
});

it('replaces the unit grid on a published building and keeps a sold unit', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->published()->create();
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);
    $sold = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor' => 2,
        'code' => '201',
        'status' => UnitStatus::Sold,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => '201'],
                            ['code' => '202', 'private_area_m2' => 70],
                        ],
                    ],
                ],
            ],
        ],
    ])->assertOk()
        ->assertJsonPath('units_summary.total', 2);

    expect($sold->fresh()->status)->toBe(UnitStatus::Sold)
        ->and(Unit::query()->where('building_id', $building->id)->where('code', '202')->exists())->toBeTrue();
});

it('rejects removing a sold unit from the grid', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->published()->create();
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);
    Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor' => 2,
        'code' => '202',
        'status' => UnitStatus::Sold,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [['code' => '201']],
                    ],
                ],
            ],
        ],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['towers']);
});

it('requires authentication to replace unit grid', function () {
    $building = Building::factory()->create();

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [],
    ])->assertUnauthorized();
});

it('denies unit grid replace to non builder', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create();

    Sanctum::actingAs(User::factory()->admin()->create());

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => 1,
                'floors' => [
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [['code' => '201']],
                    ],
                ],
            ],
        ],
    ])->assertForbidden();
});

it('persists garage spots, ground-floor shops, customized floors and reference floor', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 2,
        'category' => 'mixed',
    ]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => -1, 'kind' => FloorKind::Garage->value],
        ['number' => 0, 'kind' => FloorKind::Hall->value],
        ['number' => 2, 'kind' => FloorKind::Residential->value],
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'reference_floor' => 2,
                'floors' => [
                    [
                        'number' => -1,
                        'kind' => 'garage',
                        'customized' => false,
                        'units' => [
                            [
                                'code' => 'S1-01',
                                'private_area_m2' => 12.5,
                                'price_base' => 45000,
                                'price_competence' => '2026-08-01',
                            ],
                        ],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'customized' => false,
                        'units' => [
                            ['code' => '101', 'private_area_m2' => 38, 'price_base' => 210000],
                        ],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'customized' => true,
                        'units' => [
                            [
                                'code' => '201',
                                'private_area_m2' => 50,
                                'bedrooms' => 2,
                                'bathrooms' => 1,
                                'price_base' => 320000,
                            ],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('wizard_step', 3)
        ->assertJsonPath('towers.0.reference_floor', 2)
        ->assertJsonPath('towers.0.floors.0.number', -1)
        ->assertJsonPath('towers.0.floors.0.kind', 'garage')
        ->assertJsonPath('towers.0.floors.0.customized', false)
        ->assertJsonPath('towers.0.floors.1.number', 0)
        ->assertJsonPath('towers.0.floors.1.kind', 'hall')
        ->assertJsonPath('towers.0.floors.2.customized', true);

    $spot = Unit::query()->where('tower_id', $tower->id)->where('code', 'S1-01')->first();
    $shop = Unit::query()->where('tower_id', $tower->id)->where('code', '101')->first();

    expect($spot)->not->toBeNull()
        ->and((float) $spot->private_area_m2)->toBe(12.5)
        ->and((float) $spot->price_base)->toBe(45000.0)
        ->and($spot->floor)->toBe(-1)
        ->and($shop)->not->toBeNull()
        ->and($shop->floor)->toBe(0)
        ->and($tower->fresh()->reference_floor)->toBe(2)
        ->and(Floor::query()->where('tower_id', $tower->id)->where('number', 2)->value('customized'))->toBeTrue();
});

it('generates unit codes for ground basement and apartment floors when omitted', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'category' => 'mixed',
    ]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => -2, 'kind' => FloorKind::Garage->value],
        ['number' => 0, 'kind' => FloorKind::Hall->value],
        ['number' => 2, 'kind' => FloorKind::Residential->value],
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => -2,
                        'kind' => 'garage',
                        'units' => [
                            ['private_area_m2' => 11],
                            ['private_area_m2' => 12],
                        ],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [
                            ['private_area_m2' => 30],
                        ],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['private_area_m2' => 50],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertOk();

    expect(Unit::query()->where('tower_id', $tower->id)->orderBy('code')->pluck('code')->all())
        ->toBe(['101', '201', 'S2-01', 'S2-02']);
});

it('rejects unit codes that do not match the floor numbering rules', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => -1, 'kind' => FloorKind::Garage->value],
        ['number' => 0, 'kind' => FloorKind::Hall->value],
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => -1,
                        'kind' => 'garage',
                        'units' => [
                            ['code' => '101', 'private_area_m2' => 12],
                        ],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors.0.units.0.code']);
});

it('isolates unit grid replace between tenants', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();
    $alphaUser = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();
    $building = Building::factory()->for($beta)->create(['published' => false]);
    $tower = makeDraftTower($beta, $building, 'Torre A', 1);

    Sanctum::actingAs($alphaUser);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [['code' => '201']],
                    ],
                ],
            ],
        ],
    ])->assertNotFound();
});

it('rejects floor number 1', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 1,
                        'kind' => 'residential',
                        'units' => [['code' => '101']],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [['code' => '201']],
                    ],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors.0.number']);
});

it('rejects a habitable unit on a residential hall', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'category' => 'residential',
    ]);
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [
                            ['code' => '101', 'role' => 'habitable'],
                        ],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => '201'],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors.0.units.0.role']);
});

it('persists a shop and a garage spot on a commercial hall', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'category' => 'commercial',
    ]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => 0, 'kind' => FloorKind::Hall->value],
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [
                            ['code' => '101', 'role' => 'habitable'],
                            ['code' => 'V01', 'role' => 'garage'],
                        ],
                    ],
                ],
            ],
        ],
    ])->assertOk();

    $shop = Unit::query()->where('tower_id', $tower->id)->where('code', '101')->firstOrFail();
    $spot = Unit::query()->where('tower_id', $tower->id)->where('code', 'V01')->firstOrFail();

    expect($shop->role)->toBe(UnitRole::Habitable)
        ->and($spot->role)->toBe(UnitRole::Garage)
        ->and($shop->floor)->toBe(0)
        ->and($spot->floor)->toBe(0);
});

it('rejects unit codes L01 and 001', function (string $code) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => $code],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['towers.0.floors.1.units.0.code']);
})->with([
    'L01',
    '001',
]);

it('stores a new unit without garage fields as unassigned', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => '201'],
                        ],
                    ],
                ],
            ],
        ],
    ])->assertOk();

    $unit = Unit::query()->where('tower_id', $tower->id)->where('code', '201')->firstOrFail();

    expect($unit->no_garage)->toBeFalse()
        ->and(UnitGarageAssignment::query()->where('unit_id', $unit->id)->count())->toBe(0);
});

it('links an assigned garage code that belongs to the floor stock', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => -1, 'kind' => FloorKind::Garage->value],
        ['number' => 0, 'kind' => FloorKind::Hall->value],
        ['number' => 2, 'kind' => FloorKind::Residential->value],
    ]);
    $basement = $tower->floors->firstWhere('number', -1);
    $second = $tower->floors->firstWhere('number', 2);

    FloorGarageStock::factory()->create([
        'tenant_id' => $tenant->id,
        'floor_id' => $second->id,
        'garage_floor_id' => $basement->id,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => -1,
                        'kind' => 'garage',
                        'units' => [
                            ['code' => 'S1-01'],
                        ],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            [
                                'code' => '201',
                                'assigned_garage_codes' => ['S1-01'],
                            ],
                        ],
                    ],
                ],
            ],
        ],
    ])->assertOk();

    $unit = Unit::query()->where('tower_id', $tower->id)->where('code', '201')->firstOrFail();
    $garage = Unit::query()->where('tower_id', $tower->id)->where('code', 'S1-01')->firstOrFail();
    $assignment = UnitGarageAssignment::query()->where('unit_id', $unit->id)->first();

    expect($assignment)->not->toBeNull()
        ->and($assignment->garage_unit_id)->toBe($garage->id);
});

it('rejects an assigned garage code outside the floor stock', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => -1, 'kind' => FloorKind::Garage->value],
        ['number' => 0, 'kind' => FloorKind::Hall->value],
        ['number' => 2, 'kind' => FloorKind::Residential->value],
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => -1,
                        'kind' => 'garage',
                        'units' => [
                            ['code' => 'S1-01'],
                        ],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            [
                                'code' => '201',
                                'assigned_garage_codes' => ['S1-01'],
                            ],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['garage_unit_ids']);
});

it('clears the garage restriction and assignments when the unit has no garage', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => -1, 'kind' => FloorKind::Garage->value],
        ['number' => 0, 'kind' => FloorKind::Hall->value],
        ['number' => 2, 'kind' => FloorKind::Residential->value],
    ]);
    $basement = $tower->floors->firstWhere('number', -1);
    $second = $tower->floors->firstWhere('number', 2);
    $habitable = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $second->id,
        'floor' => 2,
        'code' => '201',
        'role' => UnitRole::Habitable,
        'no_garage' => false,
        'garage_floor_id' => $basement->id,
    ]);
    $garage = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $basement->id,
        'floor' => -1,
        'code' => 'S1-01',
        'role' => UnitRole::Garage,
    ]);
    UnitGarageAssignment::factory()->create([
        'tenant_id' => $tenant->id,
        'unit_id' => $habitable->id,
        'garage_unit_id' => $garage->id,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => -1,
                        'kind' => 'garage',
                        'units' => [
                            ['code' => 'S1-01'],
                        ],
                    ],
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            [
                                'code' => '201',
                                'no_garage' => true,
                            ],
                        ],
                    ],
                ],
            ],
        ],
    ])->assertOk();

    $fresh = Unit::query()->find($habitable->id);

    expect($fresh)->not->toBeNull()
        ->and($fresh->no_garage)->toBeTrue()
        ->and($fresh->garage_floor_id)->toBeNull()
        ->and(UnitGarageAssignment::query()->where('unit_id', $habitable->id)->exists())->toBeFalse()
        ->and(Unit::query()->whereKey($garage->id)->exists())->toBeTrue();
});

it('persists a non-sellable floor and a non-sellable unit', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 2,
        'category' => 'residential',
    ]);
    $tower = makeDraftTowerFloors($tenant, $building, 'Torre A', [
        ['number' => 0, 'kind' => FloorKind::Hall->value],
        ['number' => 2, 'kind' => FloorKind::Residential->value],
        ['number' => 3, 'kind' => FloorKind::Residential->value],
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'not_sellable' => false,
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'not_sellable' => true,
                        'units' => [
                            ['code' => '201', 'not_sellable' => false],
                        ],
                    ],
                    [
                        'number' => 3,
                        'kind' => 'residential',
                        'not_sellable' => false,
                        'units' => [
                            ['code' => '301', 'not_sellable' => true],
                        ],
                    ],
                ],
            ],
        ],
    ])->assertOk()
        ->assertJsonPath('towers.0.floors.1.not_sellable', true)
        ->assertJsonPath('towers.0.floors.2.not_sellable', false);

    $unitOnBlockedFloor = Unit::query()->where('tower_id', $tower->id)->where('code', '201')->first();
    $blockedUnit = Unit::query()->where('tower_id', $tower->id)->where('code', '301')->first();

    expect($unitOnBlockedFloor)->not->toBeNull()
        ->and($unitOnBlockedFloor->not_sellable)->toBeFalse()
        ->and($unitOnBlockedFloor->isForSale())->toBeFalse()
        ->and($blockedUnit)->not->toBeNull()
        ->and($blockedUnit->not_sellable)->toBeTrue()
        ->and($blockedUnit->isForSale())->toBeFalse();
});

it('returns the tower delivery label on the unit grid', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 2,
    ]);
    $tower = makeDraftTower($tenant, $building, 'Torre A', 1);
    $tower->update([
        'delivery_month' => '2027-12',
        'ready_to_move' => false,
    ]);

    Sanctum::actingAs($user);

    $this->putJson("/api/builder/buildings/{$building->id}/unit-grid", [
        'towers' => [
            [
                'id' => $tower->id,
                'floors' => [
                    [
                        'number' => 0,
                        'kind' => 'hall',
                        'units' => [],
                    ],
                    [
                        'number' => 2,
                        'kind' => 'residential',
                        'units' => [
                            ['code' => '201'],
                        ],
                    ],
                ],
            ],
        ],
    ])
        ->assertOk()
        ->assertJsonPath('towers.0.delivery_month', '2027-12')
        ->assertJsonPath('towers.0.ready_to_move', false)
        ->assertJsonPath('towers.0.delivery_label', 'entrega dez/2027');
});
