<?php

/**
 * @see REQ-WIZ-017
 * @see REQ-WZR-002
 * @see REQ-WZR-006
 * @see REQ-WZR-011
 */
use App\Enums\BuildingCategory;
use App\Enums\CeilingType;
use App\Enums\FloorKind;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Amenity;
use App\Models\Building;
use App\Models\BuildingAccess;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\InccIndex;
use App\Models\Reservation;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use App\Models\User;
use App\Services\UnitPriceCalculator;
use App\Tenancy\TenantContext;
use Database\Seeders\AmenitySeeder;
use Database\Seeders\BuildingSeeder;
use Database\Seeders\InccIndexSeeder;
use Database\Seeders\ReservationSeeder;
use Database\Seeders\TowerSeeder;
use Database\Seeders\UnitSeeder;
use Database\Seeders\WizardBuildingSeeder;

it('creates one published building through structure and unit-grid services', function () {
    Tenant::factory()->create(['slug' => 'construtora-alpha']);
    (new AmenitySeeder)->run();
    (new InccIndexSeeder)->run();
    (new WizardBuildingSeeder)->run();

    expect(TenantContext::has())->toBeFalse();

    $building = Building::query()->where('slug', WizardBuildingSeeder::SLUG)->first();
    $tower = $building?->towers->first();

    expect($building)->not->toBeNull()
        ->and($building->published)->toBeTrue()
        ->and($building->wizard_completed_at)->not->toBeNull()
        ->and($building->wizard_step)->toBe(3)
        ->and($building->zip)->toBe('01310100')
        ->and($building->street)->toBe('Avenida Paulista')
        ->and($building->ceiling_type)->toBe(CeilingType::Plaster)
        ->and($building->category)->toBe(BuildingCategory::Mixed)
        ->and($building->towers)->toHaveCount(1)
        ->and($tower?->name)->toBe('Torre A')
        ->and((int) $tower?->floors_count)->toBe(2)
        ->and($tower?->reference_floor)->toBe(2)
        ->and($tower?->tenant_id)->toBe($building->tenant_id)
        ->and($building->amenities->pluck('slug')->sort()->values()->all())->toBe([
            'academia',
            'agua-quente',
            'piscina',
        ]);

    $floors = Floor::query()->where('tower_id', $tower?->id)->orderBy('number')->get();

    expect($floors)->toHaveCount(4)
        ->and($floors->pluck('number')->all())->toBe([-1, 0, 2, 3])
        ->and($floors->firstWhere('number', -1)?->kind)->toBe(FloorKind::Garage)
        ->and($floors->firstWhere('number', 0)?->kind)->toBe(FloorKind::Hall)
        ->and($floors->firstWhere('number', 2)?->kind)->toBe(FloorKind::Residential)
        ->and((bool) $floors->firstWhere('number', 2)?->customized)->toBeFalse()
        ->and((bool) $floors->firstWhere('number', 3)?->customized)->toBeTrue()
        ->and($building->units)->toHaveCount(9);

    $shop = Unit::query()->where('building_id', $building->id)->where('code', '101')->first();
    $hallSpot = Unit::query()->where('building_id', $building->id)->where('code', 'V01')->first();
    $unit201 = Unit::query()->where('building_id', $building->id)->where('code', '201')->first();
    $unit301 = Unit::query()->where('building_id', $building->id)->where('code', '301')->first();
    $spot = Unit::query()->where('building_id', $building->id)->where('code', 'S1-01')->first();
    $hall = $floors->firstWhere('number', 0);
    $basement = $floors->firstWhere('number', -1);

    expect($shop)->not->toBeNull()
        ->and($shop->role)->toBe(UnitRole::Habitable)
        ->and($shop->isGarage())->toBeFalse()
        ->and($shop->floor_id)->toBe($hall?->id)
        ->and($shop->floor)->toBe(0)
        ->and((float) $shop->price_base)->toBe(210000.0)
        ->and($shop->price_competence?->toDateString())->toBe(WizardBuildingSeeder::PRICE_COMPETENCE)
        ->and($shop->bedrooms)->toBe(0)
        ->and((float) $shop->private_area_m2)->toBe(38.0)
        ->and($shop->status)->toBe(UnitStatus::Available)
        ->and($hallSpot?->floor)->toBe(0)
        ->and($hallSpot?->floor_id)->toBe($shop->floor_id)
        ->and($hallSpot?->role)->toBe(UnitRole::Garage)
        ->and($hallSpot?->isGarage())->toBeTrue()
        ->and($unit201?->floor)->toBe(2)
        ->and($unit201?->role)->toBe(UnitRole::Habitable)
        ->and((float) $unit201->price_base)->toBe(480000.0)
        ->and((float) $unit201->private_area_m2)->toBe(72.5)
        ->and($unit201->bedrooms)->toBe(2)
        ->and($unit301?->amenities->pluck('slug')->all())->toBe(['closet'])
        ->and($spot?->floor)->toBe(-1)
        ->and($spot?->role)->toBe(UnitRole::Garage)
        ->and($spot?->isGarage())->toBeTrue()
        ->and((float) $spot->private_area_m2)->toBe(12.5)
        ->and((float) $spot->price_base)->toBe(45000.0)
        ->and($spot->bedrooms)->toBeNull()
        ->and(FloorGarageStock::query()
            ->where('floor_id', $hall?->id)
            ->where('garage_floor_id', $basement?->id)
            ->exists())->toBeTrue()
        ->and(UnitGarageAssignment::query()
            ->where('unit_id', $shop->id)
            ->where('garage_unit_id', $spot?->id)
            ->exists())->toBeTrue();

    $calculator = app(UnitPriceCalculator::class);
    $current = InccIndex::query()->orderByDesc('competence')->first();

    expect($current)->not->toBeNull()
        ->and((string) $calculator->decorate($unit201)->getAttribute('price'))->toBe('489840.00');
});

it('does not duplicate the wizard building when the seeder runs twice', function () {
    Tenant::factory()->create(['slug' => 'construtora-alpha']);
    (new AmenitySeeder)->run();
    (new WizardBuildingSeeder)->run();

    $buildingId = Building::query()->where('slug', WizardBuildingSeeder::SLUG)->value('id');
    $unitCount = Unit::query()->where('building_id', $buildingId)->count();
    $completedAt = Building::query()->find($buildingId)?->wizard_completed_at;

    (new WizardBuildingSeeder)->run();
    (new TowerSeeder)->run();
    (new UnitSeeder)->run();

    expect(Building::query()->where('slug', WizardBuildingSeeder::SLUG)->count())->toBe(1)
        ->and(Unit::query()->where('building_id', $buildingId)->count())->toBe($unitCount)
        ->and(Building::query()->find($buildingId)?->wizard_completed_at?->equalTo($completedAt))->toBeTrue()
        ->and(Amenity::query()->count())->toBe(count(AmenitySeeder::definitions()));
});

it('attaches the Bosque reservation to the assigned basement spot', function () {
    Tenant::factory()->create(['slug' => 'construtora-alpha']);
    (new AmenitySeeder)->run();
    (new WizardBuildingSeeder)->run();

    $building = Building::query()->where('slug', WizardBuildingSeeder::SLUG)->firstOrFail();
    $broker = User::factory()->broker()->create(['email' => 'corretor@demo.com']);

    BuildingAccess::factory()->create([
        'tenant_id' => $building->tenant_id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);

    (new ReservationSeeder)->run();

    $shop = Unit::query()->where('building_id', $building->id)->where('code', '101')->firstOrFail();
    $spot = Unit::query()->where('building_id', $building->id)->where('code', 'S1-01')->firstOrFail();
    $reservation = Reservation::query()->where('unit_id', $shop->id)->first();

    expect($reservation)->not->toBeNull()
        ->and($reservation->garageUnits()->pluck('code')->all())->toBe(['S1-01'])
        ->and($spot->fresh()->status)->toBe(UnitStatus::Reserved)
        ->and(UnitGarageAssignment::query()->where('garage_unit_id', $spot->id)->count())->toBe(1)
        ->and(UnitGarageAssignment::query()->where('garage_unit_id', $spot->id)->value('unit_id'))->toBe($shop->id);
});

it('moves UnitSeeder halls off floor 1 onto hall 0', function () {
    Tenant::factory()->create(['slug' => 'construtora-alpha']);
    Tenant::factory()->create(['slug' => 'construtora-beta']);
    (new BuildingSeeder)->run();
    (new TowerSeeder)->run();
    (new UnitSeeder)->run();

    expect(Unit::query()->where('floor', 1)->exists())->toBeFalse()
        ->and(Floor::query()->where('number', 1)->exists())->toBeFalse();

    $aurora101 = Unit::query()
        ->where('code', '101')
        ->whereHas('building', fn ($query) => $query->where('name', 'Residencial Aurora'))
        ->first();

    expect($aurora101)->not->toBeNull()
        ->and($aurora101->floor)->toBe(0)
        ->and($aurora101->role)->toBe(UnitRole::Habitable)
        ->and($aurora101->isGarage())->toBeFalse()
        ->and($aurora101->floorRecord?->number)->toBe(0)
        ->and($aurora101->floorRecord?->kind)->toBe(FloorKind::Hall);

    $aurora201 = Unit::query()
        ->where('building_id', $aurora101->building_id)
        ->where('code', '201')
        ->first();
    $spot = Unit::query()
        ->where('building_id', $aurora101->building_id)
        ->where('code', 'S1-01')
        ->first();

    expect($aurora201?->floor)->toBe(2)
        ->and($aurora201?->role)->toBe(UnitRole::Habitable)
        ->and($spot?->floor)->toBe(-1)
        ->and($spot?->role)->toBe(UnitRole::Garage)
        ->and($spot?->isGarage())->toBeTrue()
        ->and($spot?->floorRecord?->kind)->toBe(FloorKind::Garage);

    $horizonte = Unit::query()
        ->where('code', 'A-01')
        ->whereHas('building', fn ($query) => $query->where('name', 'Edifício Horizonte'))
        ->first();

    expect($horizonte?->floor)->toBe(0)
        ->and($horizonte?->role)->toBe(UnitRole::Habitable)
        ->and($horizonte?->floorRecord?->kind)->toBe(FloorKind::Hall);

    expect(Floor::query()->where('number', 0)->distinct()->orderBy('kind')->pluck('kind')->all())->toBe([FloorKind::Hall]);
});
