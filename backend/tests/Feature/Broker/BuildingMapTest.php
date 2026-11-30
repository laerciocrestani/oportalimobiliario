<?php

use App\Models\Building;
use App\Models\BuildingAccess;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;

it('returns the openstreetmap point for a building the broker can access', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create([
        'street' => 'Rua do Comércio',
        'number' => '100',
        'neighborhood' => 'Centro',
        'city' => 'Lajeado',
        'state' => 'RS',
    ]);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);
    Sanctum::actingAs($broker);

    Http::fake([
        'nominatim.openstreetmap.org/*' => Http::response([
            [
                'lat' => '-29.4669',
                'lon' => '-51.9614',
                'display_name' => 'Rua do Comércio, Lajeado',
            ],
        ]),
    ]);

    $this->getJson("/api/broker/buildings/{$building->id}/map")
        ->assertSuccessful()
        ->assertJsonPath('latitude', -29.4669)
        ->assertJsonPath('longitude', -51.9614)
        ->assertJsonPath('label', 'Rua do Comércio, Lajeado');
});

it('denies the map when the broker has no access to the building', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create([
        'city' => 'Lajeado',
        'state' => 'RS',
    ]);

    linkBrokerToTenant($broker, $tenant);
    Sanctum::actingAs($broker);

    $this->getJson("/api/broker/buildings/{$building->id}/map")->assertForbidden();
});

it('returns not found when the building has no address', function () {
    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create([
        'street' => null,
        'number' => null,
        'neighborhood' => null,
        'city' => null,
        'state' => null,
    ]);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);
    Sanctum::actingAs($broker);

    $this->getJson("/api/broker/buildings/{$building->id}/map")
        ->assertNotFound()
        ->assertJsonPath('message', 'Endereço não informado.');
});

it('returns not found when the address cannot be geocoded', function () {
    Cache::flush();

    $tenant = Tenant::factory()->create();
    $broker = User::factory()->broker()->create();
    $building = Building::factory()->for($tenant)->create([
        'street' => 'Rua Inexistente',
        'city' => 'Lajeado',
        'state' => 'RS',
    ]);

    BuildingAccess::factory()->create([
        'tenant_id' => $tenant->id,
        'broker_id' => $broker->id,
        'building_id' => $building->id,
    ]);
    linkBrokerToTenant($broker, $tenant);
    Sanctum::actingAs($broker);

    Http::fake([
        'nominatim.openstreetmap.org/*' => Http::response([]),
    ]);

    $this->getJson("/api/broker/buildings/{$building->id}/map")
        ->assertNotFound()
        ->assertJsonPath('message', 'Não foi possível localizar o endereço no mapa.');
});
