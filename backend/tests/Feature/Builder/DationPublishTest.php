<?php

/**
 * @see REQ-DAC-019
 * @see REQ-DAC-020
 * @see REQ-DAC-022
 */
use App\Models\Dation;
use App\Models\DationMedia;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Laravel\Sanctum\Sanctum;

/**
 * @return array<string, string>
 */
function dationPublishAddress(): array
{
    return [
        'zip' => '95700000',
        'street' => 'Rua Santo Antão',
        'number' => '100',
        'neighborhood' => 'Santo Antão',
        'city' => 'Bento Gonçalves',
        'state' => 'RS',
    ];
}

it('publishes a dation that has a complete address and a photo', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create(dationPublishAddress());
    DationMedia::factory()->for($dation)->create();

    Sanctum::actingAs($user);

    $response = $this->postJson("/api/builder/dations/{$dation->id}/publish")
        ->assertOk()
        ->assertJsonPath('status', 'published')
        ->assertJsonPath('id', $dation->id);

    expect($response->json('published_at'))->not->toBeNull();

    $fresh = $dation->fresh();

    expect($fresh?->published)->toBeTrue()
        ->and($fresh?->published_at)->not->toBeNull();
});

it('keeps the draft when publish lacks the address or a photo', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $withoutAddress = Dation::factory()->for($tenant)->create([
        'city' => 'Bento Gonçalves',
    ]);
    DationMedia::factory()->for($withoutAddress)->create();
    $withoutPhoto = Dation::factory()->for($tenant)->create(dationPublishAddress());

    Sanctum::actingAs($user);

    $this->postJson("/api/builder/dations/{$withoutAddress->id}/publish")
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['address']);

    $this->postJson("/api/builder/dations/{$withoutPhoto->id}/publish")
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['media']);

    expect($withoutAddress->fresh()?->published)->toBeFalse()
        ->and($withoutAddress->fresh()?->published_at)->toBeNull()
        ->and($withoutPhoto->fresh()?->published)->toBeFalse()
        ->and($withoutPhoto->fresh()?->published_at)->toBeNull();
});

it('returns a complete dation to draft', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create([
        ...dationPublishAddress(),
        'published' => true,
        'published_at' => now(),
    ]);
    DationMedia::factory()->for($dation)->create();

    Sanctum::actingAs($user);

    $this->postJson("/api/builder/dations/{$dation->id}/unpublish")
        ->assertOk()
        ->assertJsonPath('status', 'draft')
        ->assertJsonPath('published_at', null)
        ->assertJsonPath('city', 'Bento Gonçalves');

    $fresh = $dation->fresh();

    expect($fresh?->published)->toBeFalse()
        ->and($fresh?->published_at)->toBeNull()
        ->and($fresh?->addressIsComplete())->toBeTrue()
        ->and($fresh?->media()->exists())->toBeTrue();
});

it('does not register dation routes for public, broker, or admin', function () {
    Artisan::call('route:list', ['--path' => 'dation', '--json' => true]);

    /** @var list<array{uri: string, method: string}> $routes */
    $routes = json_decode(Artisan::output(), true);

    $uris = collect($routes)->pluck('uri');

    expect($uris)->toContain('api/builder/dations/{dation}/publish')
        ->and($uris)->toContain('api/builder/dations/{dation}/unpublish')
        ->and($uris->contains(fn (string $uri): bool => str_contains($uri, 'api/public/')
            || str_contains($uri, 'api/broker/')
            || str_contains($uri, 'api/admin/')))->toBeFalse();
});
