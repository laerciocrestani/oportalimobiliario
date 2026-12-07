<?php

/**
 * @see REQ-EMP-001
 * @see REQ-EMP-005
 * @see REQ-WIZ-008
 * @see REQ-WIZ-009
 * @see REQ-WIZ-011
 * @see REQ-WIZ-015
 * @see REQ-PAV-006
 */
use App\Enums\BuildingCategory;
use App\Enums\BuildingForm;
use App\Enums\FloorKind;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Enums\UserActivityAction;
use App\Models\Block;
use App\Models\Building;
use App\Models\BuildingMedia;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\InccIndex;
use App\Models\Tenant;
use App\Models\UnitGarageAssignment;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('lists buildings scoped to tenant', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();

    $alphaUser = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();
    Building::factory()->for($alpha)->create(['name' => 'Alpha Building']);
    Building::factory()->for($beta)->create(['name' => 'Beta Building']);

    Sanctum::actingAs($alphaUser);

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.name', 'Alpha Building');
});

it('lists only the requested listing status', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    Building::factory()->published()->for($tenant)->create(['name' => 'Publicado']);
    Building::factory()->for($tenant)->create(['name' => 'Rascunho', 'published' => false]);
    Building::factory()->inactive()->for($tenant)->create(['name' => 'Inativo']);

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/buildings?listing_status=published')
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.name', 'Publicado');

    $this->getJson('/api/builder/buildings?listing_status=draft')
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.name', 'Rascunho');

    $this->getJson('/api/builder/buildings?listing_status=inactive')
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.name', 'Inativo');

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonCount(3);

    $this->getJson('/api/builder/buildings?listing_status=sold')
        ->assertUnprocessable();
});

it('includes units summary when listing buildings', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();

    Unit::factory()->for($tenant)->for($building)->count(2)->create([
        'status' => UnitStatus::Available,
    ]);
    Unit::factory()->for($tenant)->for($building)->sold()->create();
    Unit::factory()->for($tenant)->for($building)->preReserved()->create();

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonPath('0.units_summary.total', 4)
        ->assertJsonPath('0.units_summary.available', 2)
        ->assertJsonPath('0.units_summary.pre_reserved', 1)
        ->assertJsonPath('0.units_summary.sold', 1)
        ->assertJsonPath('0.units_summary.reserved', 0)
        ->assertJsonPath('0.units_summary.unavailable', 0);
});

it('includes the card data of a vertical building when listing', function () {
    InccIndex::factory()->create(['competence' => '2026-02-01', 'value' => '1000.000000']);
    InccIndex::factory()->create(['competence' => '2026-07-01', 'value' => '1020.500000']);

    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['category' => BuildingCategory::Mixed]);
    $towerA = Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre A']);
    $towerB = Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre B']);

    foreach ([-2, -1, 0, 2, 3, 4] as $number) {
        Floor::factory()->for($towerA)->create([
            'number' => $number,
            'kind' => match (true) {
                $number < 0 => FloorKind::Garage,
                $number === 0 => FloorKind::Hall,
                default => FloorKind::Residential,
            },
        ]);
    }

    foreach ([-1, 0, 2] as $number) {
        Floor::factory()->for($towerB)->create([
            'number' => $number,
            'kind' => $number === 0 ? FloorKind::Hall : ($number < 0 ? FloorKind::Garage : FloorKind::Residential),
        ]);
    }

    Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $towerA->id,
        'price' => 100000,
        'price_base' => 100000,
        'price_competence' => '2026-02-01',
    ]);
    Unit::factory()->for($tenant)->for($building)->sold()->create([
        'tower_id' => $towerB->id,
        'price' => 400000,
        'price_base' => 400000,
        'price_competence' => '2026-07-01',
    ]);
    Unit::factory()->for($tenant)->for($building)->garage()->create([
        'tower_id' => $towerA->id,
        'price' => 5000,
        'price_base' => 5000,
        'price_competence' => '2026-07-01',
    ]);

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonPath('0.form', 'vertical')
        ->assertJsonPath('0.category', 'mixed')
        ->assertJsonPath('0.list_card.towers_count', 2)
        ->assertJsonPath('0.list_card.blocks_count', 0)
        ->assertJsonPath('0.list_card.floors_above', ['min' => 1, 'max' => 3])
        ->assertJsonPath('0.list_card.basements', ['min' => 1, 'max' => 2])
        ->assertJsonPath('0.list_card.price_min', '102050.00')
        ->assertJsonPath('0.list_card.price_max', '400000.00');
});

it('counts every floor above the basement when the tower has no hall', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create();

    foreach ([-1, 0, 2, 3] as $number) {
        Floor::factory()->for($tower)->create([
            'number' => $number,
            'kind' => $number < 0 ? FloorKind::Garage : FloorKind::Residential,
        ]);
    }

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonPath('0.list_card.floors_above', ['min' => 3, 'max' => 3])
        ->assertJsonPath('0.list_card.basements', ['min' => 1, 'max' => 1]);
});

it('uses the stored amount for the card price range of a fixed price building', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['price_mode' => 'fixed']);

    Unit::factory()->for($tenant)->for($building)->create(['price' => 250000, 'price_base' => 250000]);
    Unit::factory()->for($tenant)->for($building)->create(['price' => 300000, 'price_base' => 300000]);
    Unit::factory()->for($tenant)->for($building)->create([
        'price' => 900000,
        'price_base' => 900000,
        'not_sellable' => true,
    ]);

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonPath('0.list_card.price_min', '250000.00')
        ->assertJsonPath('0.list_card.price_max', '300000.00');
});

it('lists a subdivision card with blocks and without floors', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);
    Block::factory()->for($tenant)->for($building)->create(['name' => 'Quadra A']);
    Block::factory()->for($tenant)->for($building)->create(['name' => 'Quadra B', 'sort_order' => 1]);

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonPath('0.list_card.towers_count', 0)
        ->assertJsonPath('0.list_card.blocks_count', 2)
        ->assertJsonPath('0.list_card.floors_above', null)
        ->assertJsonPath('0.list_card.basements', null)
        ->assertJsonPath('0.list_card.price_min', null)
        ->assertJsonPath('0.list_card.price_max', null);
});

it('shows the block of each subdivision unit', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);
    $block = Block::factory()->for($tenant)->for($building)->create(['name' => 'Quadra A']);
    Unit::factory()->for($tenant)->for($building)->create(['block_id' => $block->id, 'floor' => null]);

    Sanctum::actingAs($user);

    $this->getJson("/api/builder/buildings/{$building->id}")
        ->assertOk()
        ->assertJsonPath('units.0.block.name', 'Quadra A');
});

it('includes cover image when listing buildings', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['name' => 'With Cover']);

    $cover = BuildingMedia::factory()->for($building)->internal()->create([
        'sort_order' => 0,
        'mime_type' => 'image/jpeg',
    ]);

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/buildings')
        ->assertOk()
        ->assertJsonPath('0.cover_image.id', $cover->id)
        ->assertJsonPath('0.cover_image.url', "/builder/buildings/{$building->id}/media/{$cover->id}/file");
});

it('creates building for builder', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'New Building',
        'published' => true,
    ])
        ->assertCreated()
        ->assertJsonPath('name', 'New Building')
        ->assertJsonPath('published', true)
        ->assertJsonPath('units_summary.total', 0);

    expect(Building::query()->count())->toBe(1);
    assertUserActivity($user, UserActivityAction::BuildingCreated, 'New Building');
});

it('stores a deactivated building with deactivated_at', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Empreendimento encerrado',
        'deactivated' => true,
    ])->assertCreated()
        ->assertJsonPath('published', false)
        ->assertJsonPath('deactivated_at', fn ($value) => is_string($value));

    expect(Building::query()->where('name', 'Empreendimento encerrado')->first()?->deactivated_at)->not->toBeNull();
});

it('creates building with address as unpublished wizard draft', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Residencial Aurora',
        'zip' => '01310-100',
        'street' => 'Avenida Paulista',
        'number' => '1000',
        'complement' => 'Conjunto 12',
        'neighborhood' => 'Bela Vista',
        'city' => 'São Paulo',
        'state' => 'sp',
        'wizard_step' => 1,
    ])
        ->assertCreated()
        ->assertJsonPath('name', 'Residencial Aurora')
        ->assertJsonPath('zip', '01310100')
        ->assertJsonPath('street', 'Avenida Paulista')
        ->assertJsonPath('number', '1000')
        ->assertJsonPath('neighborhood', 'Bela Vista')
        ->assertJsonPath('city', 'São Paulo')
        ->assertJsonPath('state', 'SP')
        ->assertJsonPath('published', false)
        ->assertJsonPath('wizard_step', 1)
        ->assertJsonPath('wizard_completed_at', null);
});

it('updates building address', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['name' => 'Rascunho']);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'zip' => '01310100',
        'street' => 'Rua Augusta',
        'number' => '200',
        'neighborhood' => 'Consolação',
        'city' => 'São Paulo',
        'state' => 'SP',
        'wizard_step' => 1,
    ])
        ->assertOk()
        ->assertJsonPath('street', 'Rua Augusta')
        ->assertJsonPath('zip', '01310100')
        ->assertJsonPath('wizard_step', 1);
});

it('rejects invalid zip on create', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/buildings', [
        'name' => 'Sem CEP válido',
        'zip' => '123',
    ])->assertUnprocessable()->assertJsonValidationErrors(['zip']);
});

it('shows building with towers units and summary', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $towerA = Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre A', 'sort_order' => 0]);
    $towerB = Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre B', 'sort_order' => 1]);

    Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $towerA->id,
        'code' => '101',
        'status' => UnitStatus::Available,
    ]);
    Unit::factory()->for($tenant)->for($building)->reserved()->create([
        'tower_id' => $towerB->id,
        'code' => '201',
    ]);

    Sanctum::actingAs($user);

    $this->getJson("/api/builder/buildings/{$building->id}")
        ->assertOk()
        ->assertJsonPath('units_summary.total', 2)
        ->assertJsonPath('units_summary.available', 1)
        ->assertJsonPath('units_summary.reserved', 1)
        ->assertJsonCount(2, 'towers')
        ->assertJsonPath('towers.0.name', 'Torre A')
        ->assertJsonPath('towers.0.units_summary.available', 1)
        ->assertJsonPath('towers.1.units_summary.reserved', 1)
        ->assertJsonCount(2, 'units');
});

it('shows the garage choice the editor needs to save again', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create(['name' => 'Torre A', 'sort_order' => 0]);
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
    $habitable = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $residential->id,
        'floor' => 2,
        'code' => '201',
        'role' => UnitRole::Habitable,
        'no_garage' => true,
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

    $this->getJson("/api/builder/buildings/{$building->id}")
        ->assertOk()
        ->assertJsonPath('units.0.no_garage', true)
        ->assertJsonPath('units.0.assigned_garage_units.0.code', 'S1-01')
        ->assertJsonPath('towers.0.floors.1.garage_floor_numbers.0', -1)
        ->assertJsonMissingPath('towers.0.floors.1.stock_links');
});

it('manages units nested under building', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create();

    Sanctum::actingAs($user);

    $this->postJson("/api/builder/buildings/{$building->id}/units", [
        'tower_id' => $tower->id,
        'code' => '501',
        'price' => 500000,
    ])
        ->assertCreated()
        ->assertJsonPath('code', '501')
        ->assertJsonPath('status', 'available')
        ->assertJsonPath('tower_id', $tower->id);

    $this->getJson("/api/builder/buildings/{$building->id}/units")
        ->assertOk()
        ->assertJsonCount(1);
});

it('denies building routes to non builder', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->getJson('/api/builder/buildings')->assertForbidden();
});

it('isolates buildings between tenants on show', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();
    $alphaUser = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();
    $building = Building::factory()->for($beta)->create();

    Sanctum::actingAs($alphaUser);

    $this->getJson("/api/builder/buildings/{$building->id}")
        ->assertNotFound();
});

it('publishes a draft when available units have price', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 4,
        'wizard_completed_at' => null,
    ]);
    Unit::factory()->for($tenant)->for($building)->create([
        'status' => UnitStatus::Available,
        'price' => 520000,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'description' => 'Residencial com duas torres.',
        'published' => true,
        'wizard_step' => 4,
    ])
        ->assertOk()
        ->assertJsonPath('published', true)
        ->assertJsonPath('description', 'Residencial com duas torres.')
        ->assertJsonPath('wizard_step', 4);

    expect($building->fresh()->wizard_completed_at)->not->toBeNull();
});

it('deactivates a building without treating it as a draft and republishes it', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->published()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'published' => false,
        'deactivated' => true,
    ])->assertOk()
        ->assertJsonPath('published', false)
        ->assertJsonPath('deactivated_at', fn ($value) => is_string($value));

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'description' => 'Continua inativo.',
        'published' => false,
    ])->assertOk()
        ->assertJsonPath('published', false)
        ->assertJsonPath('deactivated_at', fn ($value) => is_string($value));

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'published' => true,
    ])->assertOk()
        ->assertJsonPath('published', true)
        ->assertJsonPath('deactivated_at', null);
});

it('publishes when an available unit has no price', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create(['published' => false]);
    Unit::factory()->for($tenant)->for($building)->create([
        'status' => UnitStatus::Available,
        'price' => null,
        'price_base' => null,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'published' => true,
    ])->assertOk()
        ->assertJsonPath('published', true);

    expect($building->fresh()->published)->toBeTrue()
        ->and($building->fresh()->wizard_completed_at)->not->toBeNull();
});

it('keeps a wizard draft unpublished after media step', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'published' => false,
        'wizard_step' => 3,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'description' => 'Texto do rascunho.',
        'published' => false,
        'wizard_step' => 4,
    ])
        ->assertOk()
        ->assertJsonPath('published', false)
        ->assertJsonPath('wizard_step', 4)
        ->assertJsonPath('wizard_completed_at', null);
});

it('stores building finishing defaults on update', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'ceiling_type' => 'plaster',
        'opening_type' => 'aluminum',
        'flooring_type' => 'porcelain',
        'solar_position' => 'north',
        'sun_period' => 'morning',
    ])
        ->assertOk()
        ->assertJsonPath('ceiling_type', 'plaster')
        ->assertJsonPath('opening_type', 'aluminum')
        ->assertJsonPath('flooring_type', 'porcelain')
        ->assertJsonPath('solar_position', 'north')
        ->assertJsonPath('sun_period', 'morning');
});

it('rejects unknown building finishing defaults', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'ceiling_type' => 'marble',
    ])->assertUnprocessable();
});

it('stores unit spec sheet and mirrors price into price_base', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create();
    $tower = Tower::factory()->for($tenant)->for($building)->create();

    Sanctum::actingAs($user);

    $response = $this->postJson("/api/builder/buildings/{$building->id}/units", [
        'tower_id' => $tower->id,
        'code' => '704',
        'floor' => 7,
        'price' => 610000,
        'bedrooms' => 2,
        'bathrooms' => 2,
        'suites' => 1,
        'powder_rooms' => 0,
        'balconies' => 1,
        'private_area_m2' => 78.5,
        'total_area_m2' => 92,
        'property_position' => 'front',
        'solar_position' => 'east',
        'sun_period' => 'afternoon',
        'ceiling_type' => 'plaster',
        'price_competence' => '2026-07-01',
    ]);

    $response
        ->assertCreated()
        ->assertJsonPath('code', '704')
        ->assertJsonPath('price', null)
        ->assertJsonPath('price_base', '610000.00')
        ->assertJsonPath('price_incc_current', null)
        ->assertJsonPath('private_area_m2', '78.50')
        ->assertJsonPath('bedrooms', 2)
        ->assertJsonPath('property_position', 'front');

    expect($response->json('floor_id'))->not->toBeNull();
});

it('rejects commercial category when a residential floor exists', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'category' => BuildingCategory::Residential,
    ]);
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    $floor = Floor::factory()->for($tower)->create([
        'number' => 2,
        'kind' => FloorKind::Residential,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'category' => BuildingCategory::Commercial->value,
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['category']);

    expect($building->fresh()->category)->toBe(BuildingCategory::Residential)
        ->and($floor->fresh()->kind)->toBe(FloorKind::Residential);
});

it('rejects residential category when a commercial floor exists', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'category' => BuildingCategory::Commercial,
    ]);
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    $floor = Floor::factory()->for($tower)->create([
        'number' => 2,
        'kind' => FloorKind::Commercial,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'category' => BuildingCategory::Residential->value,
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['category']);

    expect($building->fresh()->category)->toBe(BuildingCategory::Commercial)
        ->and($floor->fresh()->kind)->toBe(FloorKind::Commercial);
});

it('rejects residential category when a hall floor has a habitable unit', function (BuildingCategory $category) {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'category' => $category,
    ]);
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    $hall = Floor::factory()->for($tower)->create([
        'number' => 0,
        'kind' => FloorKind::Hall,
    ]);
    Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => $tower->id,
        'floor_id' => $hall->id,
        'floor' => 0,
        'role' => UnitRole::Habitable,
        'code' => '101',
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'category' => BuildingCategory::Residential->value,
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['category']);

    expect($building->fresh()->category)->toBe($category)
        ->and($hall->fresh()->kind)->toBe(FloorKind::Hall);
})->with([
    'commercial' => BuildingCategory::Commercial,
    'mixed' => BuildingCategory::Mixed,
]);

it('allows changing a residential building to mixed', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $building = Building::factory()->for($tenant)->create([
        'category' => BuildingCategory::Residential,
    ]);
    $tower = Tower::factory()->for($tenant)->for($building)->create();
    Floor::factory()->for($tower)->create([
        'number' => 2,
        'kind' => FloorKind::Residential,
    ]);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'category' => BuildingCategory::Mixed->value,
    ])
        ->assertOk()
        ->assertJsonPath('category', BuildingCategory::Mixed->value);

    expect($building->fresh()->category)->toBe(BuildingCategory::Mixed);
});

it('requires authentication to update a building', function () {
    $building = Building::factory()->create();

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'category' => BuildingCategory::Mixed->value,
    ])->assertUnauthorized();
});

it('isolates building category updates between tenants', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();
    $alphaUser = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();
    $building = Building::factory()->for($beta)->create([
        'category' => BuildingCategory::Residential,
    ]);

    Sanctum::actingAs($alphaUser);

    $this->patchJson("/api/builder/buildings/{$building->id}", [
        'category' => BuildingCategory::Commercial->value,
    ])->assertNotFound();

    expect(Building::query()->withoutGlobalScope('tenant')->find($building->id)?->category)
        ->toBe(BuildingCategory::Residential);
});
