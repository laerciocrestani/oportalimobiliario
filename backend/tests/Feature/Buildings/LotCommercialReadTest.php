<?php

/**
 * @see REQ-FORMA-016
 * @see REQ-FORMA-019
 * @see REQ-FORMA-020
 * @see REQ-TIPO-004
 * @see REQ-TIPO-008
 */

use App\Enums\BuildingForm;
use App\Models\Block;
use App\Models\BrokerTenant;
use App\Models\Building;
use App\Models\BuildingAccess;
use App\Models\Reservation;
use App\Models\ReservationProposal;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\UnitHouse;
use App\Models\UnitPlot;
use App\Models\User;
use App\Services\ContractVariableResolver;
use App\Services\ReservationGarageService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Symfony\Component\HttpKernel\Exception\HttpException;

function sellableLot(Building $building, Tenant $tenant): Unit
{
    $block = Block::factory()->for($tenant)->for($building)->create(['name' => 'Quadra A']);
    $lot = Unit::factory()->for($tenant)->for($building)->create([
        'tower_id' => null,
        'block_id' => $block->id,
        'code' => '1',
        'floor' => null,
        'area_m2' => 360,
        'private_area_m2' => 360,
        'price' => 480000,
        'price_base' => 480000,
        'status' => 'available',
    ]);
    UnitPlot::factory()->for($tenant)->for($lot)->create([
        'area_m2' => 360,
        'frontage_m' => 12,
        'rear_m' => 12,
        'left_side_m' => 30,
        'right_side_m' => 30,
        'corner' => true,
    ]);
    UnitHouse::factory()->for($tenant)->for($lot)->create([
        'built_area_m2' => 92,
        'bedrooms' => 3,
        'parking_spaces' => 2,
    ]);

    return $lot;
}

it('publishes the lot with the land sheet and the house sheet', function () {
    $tenant = Tenant::factory()->create();
    $subdivision = Building::factory()->for($tenant)->published()->create([
        'form' => BuildingForm::Subdivision,
        'name' => 'Loteamento das Palmeiras',
    ]);
    $houses = Building::factory()->for($tenant)->published()->create([
        'form' => BuildingForm::SemiDetached,
        'name' => 'Casas do Parque',
    ]);
    sellableLot($subdivision, $tenant);
    sellableLot($houses, $tenant);

    $this->getJson("/api/public/buildings/{$subdivision->slug}")
        ->assertOk()
        ->assertJsonPath('units.0.plot.frontage_m', '12.00')
        ->assertJsonPath('units.0.plot.corner', true)
        ->assertJsonPath('units.0.block.name', 'Quadra A')
        ->assertJsonMissingPath('units.0.house');

    $this->getJson("/api/public/buildings/{$houses->slug}")
        ->assertOk()
        ->assertJsonPath('form', 'semi_detached')
        ->assertJsonMissingPath('units.0.house.category')
        ->assertJsonPath('units.0.house.parking_spaces', 2)
        ->assertJsonPath('units.0.house.bedrooms', 3)
        ->assertJsonPath('units.0.price_base', '480000.00');

    $this->getJson('/api/public/buildings')
        ->assertOk()
        ->assertJsonFragment(['slug' => $houses->slug, 'form' => 'semi_detached'])
        ->assertJsonFragment(['slug' => $subdivision->slug, 'form' => 'subdivision']);
});

it('publishes the house sheet of a house and a townhouse on the public building', function () {
    $tenant = Tenant::factory()->create();
    $house = Building::factory()->for($tenant)->published()->create([
        'form' => BuildingForm::House,
        'name' => 'Casa do Lago',
    ]);
    $townhouse = Building::factory()->for($tenant)->published()->create([
        'form' => BuildingForm::Townhouse,
        'name' => 'Vila dos Sobrados',
    ]);
    sellableLot($house, $tenant);
    sellableLot($townhouse, $tenant);
    sellableLot($townhouse, $tenant);

    $this->getJson("/api/public/buildings/{$house->slug}")
        ->assertOk()
        ->assertJsonPath('form', 'house')
        ->assertJsonMissingPath('units.0.house.category')
        ->assertJsonPath('units.0.house.bedrooms', 3);

    DB::flushQueryLog();
    DB::enableQueryLog();

    $this->getJson("/api/public/buildings/{$townhouse->slug}")
        ->assertOk()
        ->assertJsonPath('form', 'townhouse')
        ->assertJsonMissingPath('units.0.house.category')
        ->assertJsonPath('units.0.house.parking_spaces', 2)
        ->assertJsonPath('units.0.block.name', 'Quadra A')
        ->assertJsonCount(2, 'units');

    $buildingReads = collect(DB::getQueryLog())
        ->filter(fn (array $query): bool => preg_match('/from\s+"?buildings"?/i', $query['query']) === 1)
        ->count();

    expect($buildingReads)->toBe(1);
});

it('keeps a vertical unit without a lot sheet', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->published()->create();
    Unit::factory()->for($tenant)->for($building)->create([
        'code' => '101',
        'status' => 'available',
    ]);

    $this->getJson("/api/public/buildings/{$building->slug}")
        ->assertOk()
        ->assertJsonPath('units.0.code', '101')
        ->assertJsonMissingPath('units.0.plot')
        ->assertJsonMissingPath('units.0.house')
        ->assertJsonMissingPath('units.0.block');
});

it('shows the lot to the broker with the sheets and without garage stock', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);
    sellableLot($building, $tenant);

    BrokerTenant::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
    ]);
    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);

    Sanctum::actingAs($broker);

    $this->getJson('/api/broker/units')
        ->assertOk()
        ->assertJsonPath('0.code', '1')
        ->assertJsonPath('0.block.name', 'Quadra A')
        ->assertJsonPath('0.plot.area_m2', '360.00')
        ->assertJsonPath('0.building.form', 'semi_detached')
        ->assertJsonMissingPath('0.house.category')
        ->assertJsonPath('0.house.parking_spaces', 2)
        ->assertJsonPath('0.assigned_garage_units', []);
});

it('keeps the sold price on the lot and describes the house without a garage spot', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create([
        'form' => BuildingForm::SemiDetached,
        'name' => 'Casas do Parque',
    ]);
    $lot = sellableLot($building, $tenant);
    $reservation = Reservation::factory()->for($tenant)->create([
        'unit_id' => $lot->id,
        'broker_id' => $broker->id,
    ]);
    ReservationProposal::factory()->create([
        'reservation_id' => $reservation->id,
        'land_value' => 90000,
    ]);

    Model::preventLazyLoading();

    try {
        $values = (new ContractVariableResolver)->systemValues($reservation->fresh());
    } finally {
        Model::preventLazyLoading(false);
    }

    expect($values['preco_final'])->toContain('480.000')
        ->and($values['preco_final'])->not->toContain('90.000')
        ->and($values['valor_terreno'])->toContain('90.000')
        ->and($values['codigo_unidade'])->toBe('1')
        ->and($values['descricao_imovel'])->toContain('lote nº 1')
        ->and($values['descricao_imovel'])->toContain('2 vagas')
        ->and($values['dados_unidade'])->toContain('Quadra A')
        ->and($values['tipo_unidade'])->toBe('Geminados')
        ->and($values['dados_unidade'])->toContain('Geminados')
        ->and($values['descricao_imovel'])->toContain('Geminados')
        ->and($values['vagas_garagem'])->toBe('2 vagas')
        ->and($values['box'])->toBe('');
});

it('names casa and sobrados from the building form and keeps the hidden block out of the house clause', function (BuildingForm $form, string $label, bool $listsBlock) {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create([
        'form' => $form,
        'name' => 'Casas do Parque',
    ]);
    $lot = sellableLot($building, $tenant);
    $reservation = Reservation::factory()->for($tenant)->create([
        'unit_id' => $lot->id,
        'broker_id' => $broker->id,
    ]);

    Model::preventLazyLoading();

    try {
        $values = (new ContractVariableResolver)->systemValues($reservation->fresh());
    } finally {
        Model::preventLazyLoading(false);
    }

    expect($values['tipo_unidade'])->toBe($label)
        ->and($values['dados_unidade'])->toContain($label)
        ->and($values['descricao_imovel'])->toContain($label)
        ->and(str_contains($values['dados_unidade'], 'Quadra'))->toBe($listsBlock);
})->with([
    'casa' => [BuildingForm::House, 'Casa', false],
    'sobrados' => [BuildingForm::Townhouse, 'Sobrados', true],
]);

it('rejects a garage choice for a lot', function () {
    $tenant = Tenant::factory()->create();
    $building = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);
    $lot = sellableLot($building, $tenant);

    expect(fn () => app(ReservationGarageService::class)->lockPrimaryAndGarages($lot, [(string) Str::uuid()]))
        ->toThrow(HttpException::class, 'Lote não recebe vaga de garagem.');

    [$primary, $garages] = DB::transaction(
        fn () => app(ReservationGarageService::class)->lockPrimaryAndGarages($lot->fresh(), []),
    );

    expect($primary->id)->toBe($lot->id)
        ->and($garages)->toBeEmpty();
});
