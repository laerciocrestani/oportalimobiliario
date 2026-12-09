<?php

/**
 * @see REQ-DAC-001
 * @see REQ-DAC-002
 * @see REQ-DAC-004
 * @see REQ-DAC-007
 * @see REQ-DAC-008
 * @see REQ-DAC-013
 * @see REQ-DAC-023
 * @see REQ-DAC-024
 */
use App\Models\Dation;
use App\Models\Tenant;
use App\Models\User;
use App\Support\BuilderPermissions;
use Laravel\Sanctum\Sanctum;

it('creates, shows, updates and deletes a dation in the tenant', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $created = $this->postJson('/api/builder/dations', [
        'kind' => 'house',
        'price_brl' => 200000,
        'neighborhood' => 'Santo Antão',
        'city' => 'Bento Gonçalves',
        'state' => 'rs',
    ])->assertCreated()
        ->assertJsonPath('kind', 'house')
        ->assertJsonPath('status', 'draft')
        ->assertJsonPath('price_brl', '200000.00')
        ->assertJsonPath('state', 'RS')
        ->assertJsonPath('label', 'Casa no bairro Santo Antão em Bento Gonçalves')
        ->assertJsonPath('published_at', null);

    $id = $created->json('id');

    $this->getJson('/api/builder/dations')
        ->assertOk()
        ->assertJsonPath('0.id', $id)
        ->assertJsonPath('0.status', 'draft')
        ->assertJsonPath('0.label', 'Casa no bairro Santo Antão em Bento Gonçalves');

    $this->getJson("/api/builder/dations/{$id}")
        ->assertOk()
        ->assertJsonPath('id', $id)
        ->assertJsonPath('city', 'Bento Gonçalves');

    $this->patchJson("/api/builder/dations/{$id}", [
        'price_brl' => 250000,
        'city' => 'Garibaldi',
    ])->assertOk()
        ->assertJsonPath('price_brl', '250000.00')
        ->assertJsonPath('city', 'Garibaldi')
        ->assertJsonPath('status', 'draft')
        ->assertJsonPath('neighborhood', 'Santo Antão');

    $this->patchJson("/api/builder/dations/{$id}", [
        'published' => true,
        'published_at' => now()->toJSON(),
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['published', 'published_at']);

    expect(Dation::query()->find($id)?->published)->toBeFalse()
        ->and(Dation::query()->find($id)?->published_at)->toBeNull();

    $this->deleteJson("/api/builder/dations/{$id}")
        ->assertNoContent();

    $this->getJson("/api/builder/dations/{$id}")
        ->assertNotFound();
});

it('rejects requests without a token', function () {
    $this->getJson('/api/builder/dations')->assertUnauthorized();
    $this->postJson('/api/builder/dations', [])->assertUnauthorized();
    $this->getJson('/api/builder/dations/'.fake()->uuid())->assertUnauthorized();
});

it('rejects a builder without dations.manage', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions([
        BuilderPermissions::VIEW_BUILDINGS,
    ])->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/dations')->assertForbidden();
    $this->postJson('/api/builder/dations', [])->assertForbidden();
    $this->getJson("/api/builder/dations/{$dation->id}")->assertForbidden();
    $this->patchJson("/api/builder/dations/{$dation->id}", [
        'city' => 'Caxias do Sul',
    ])->assertForbidden();
    $this->deleteJson("/api/builder/dations/{$dation->id}")->assertForbidden();

    expect($dation->fresh()?->city)->not->toBe('Caxias do Sul');
});

it('rejects a dation from another tenant', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();
    $dation = Dation::factory()->for($beta)->create([
        'city' => 'Porto Alegre',
    ]);

    Sanctum::actingAs($user);

    $this->getJson("/api/builder/dations/{$dation->id}")->assertForbidden();
    $this->patchJson("/api/builder/dations/{$dation->id}", [
        'city' => 'Caxias do Sul',
    ])->assertForbidden();
    $this->deleteJson("/api/builder/dations/{$dation->id}")->assertForbidden();

    $this->getJson('/api/builder/dations')
        ->assertOk()
        ->assertJsonCount(0);

    expect(Dation::query()->withoutGlobalScope('tenant')->find($dation->id)?->city)->toBe('Porto Alegre');
});

it('rejects a negative price', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/dations', [
        'price_brl' => -1,
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['price_brl']);

    expect(Dation::query()->count())->toBe(0);
});

it('rejects an invalid cpf', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->postJson('/api/builder/dations', [
        'previous_owner_cpf' => '111.111.111-11',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['previous_owner_cpf']);

    expect(Dation::query()->count())->toBe(0);
});

it('stores an incomplete draft and hides patrimony on the list', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();

    Sanctum::actingAs($user);

    $created = $this->postJson('/api/builder/dations', [
        'occupancy' => 'vacant',
        'encumbrance' => 'encumbered',
        'encumbrance_notes' => 'Hipoteca',
        'registry_number' => '12345',
        'previous_owner_name' => 'João Souza',
        'previous_owner_cpf' => '529.982.247-25',
    ])->assertCreated()
        ->assertJsonPath('status', 'draft')
        ->assertJsonPath('kind', null)
        ->assertJsonPath('street', null)
        ->assertJsonPath('number', null)
        ->assertJsonPath('occupancy', 'vacant')
        ->assertJsonPath('encumbrance', 'encumbered')
        ->assertJsonPath('encumbrance_notes', 'Hipoteca')
        ->assertJsonPath('registry_number', '12345')
        ->assertJsonPath('previous_owner_name', 'João Souza')
        ->assertJsonPath('previous_owner_cpf', '52998224725')
        ->assertJsonPath('published_at', null);

    $id = $created->json('id');

    $listed = $this->getJson('/api/builder/dations')
        ->assertOk()
        ->assertJsonPath('0.id', $id)
        ->json('0');

    expect($listed)->not->toHaveKeys([
        'previous_owner_cpf',
        'previous_owner_name',
        'registry_number',
        'encumbrance_notes',
        'occupancy',
        'encumbrance',
    ]);

    $this->getJson("/api/builder/dations/{$id}")
        ->assertOk()
        ->assertJsonPath('previous_owner_cpf', '52998224725')
        ->assertJsonPath('previous_owner_name', 'João Souza')
        ->assertJsonPath('registry_number', '12345')
        ->assertJsonPath('encumbrance_notes', 'Hipoteca')
        ->assertJsonPath('occupancy', 'vacant')
        ->assertJsonPath('encumbrance', 'encumbered');
});

it('filters the list by neighborhood and city', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $bento = Dation::factory()->for($tenant)->create([
        'neighborhood' => 'Santo Antão',
        'city' => 'Bento Gonçalves',
        'street' => 'Rua Santo Antão',
    ]);
    $porto = Dation::factory()->for($tenant)->create([
        'neighborhood' => 'Centro',
        'city' => 'Porto Alegre',
        'street' => 'Rua da Praia',
    ]);

    Sanctum::actingAs($user);

    $this->getJson('/api/builder/dations?q='.urlencode('Santo Antão'))
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.id', $bento->id);

    $this->getJson('/api/builder/dations?q='.urlencode('Porto Alegre'))
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.id', $porto->id);

    $this->getJson('/api/builder/dations?q='.urlencode('Bento'))
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.id', $bento->id);
});
