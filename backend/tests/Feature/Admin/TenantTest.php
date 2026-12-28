<?php

/**
 * @see REQ-ADM-001
 * @see REQ-ADM-003
 * @see REQ-LOG-003
 */
use App\Enums\UserActivityAction;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantAdminInviteService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery\MockInterface;

it('lists tenants for admin', function () {
    Tenant::factory()->count(2)->create();
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->getJson('/api/admin/tenants')
        ->assertOk()
        ->assertJsonStructure(['data']);
});

it('creates tenant as admin', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $this->postJson('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'slug' => 'nova-construtora',
        'email' => 'admin@nova-construtora.test',
    ])
        ->assertCreated()
        ->assertJsonPath('name', 'Nova Construtora')
        ->assertJsonPath('primary_email', 'admin@nova-construtora.test');

    $tenant = Tenant::query()->where('slug', 'nova-construtora')->first();

    $event = assertUserActivity($admin, UserActivityAction::TenantCreated, 'Nova Construtora', $tenant?->id);
    expect($event->tenant_id)->toBe($tenant?->id)
        ->and($event->message)->toContain('slug nova-construtora');
});

it('stores the company logo on the tenant', function () {
    Storage::fake('r2_public');
    Sanctum::actingAs(User::factory()->admin()->create());

    $response = $this->post('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'logo@nova-construtora.test',
        'logo' => UploadedFile::fake()->create('logo.png', 20, 'image/png'),
    ])->assertCreated();

    $tenant = Tenant::query()->where('primary_email', 'logo@nova-construtora.test')->first();

    expect($tenant?->logo_path)->toStartWith("tenants/{$tenant?->id}/logo.");
    Storage::disk('r2_public')->assertExists((string) $tenant?->logo_path);
    $response->assertJsonPath('logo_url', Storage::disk('r2_public')->url((string) $tenant?->logo_path));
});

it('rejects a logo that is not an image', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->post('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'pdf@nova-construtora.test',
        'logo' => UploadedFile::fake()->create('logo.pdf', 20, 'application/pdf'),
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['logo']);

    expect(Tenant::query()->where('primary_email', 'pdf@nova-construtora.test')->exists())->toBeFalse();
});

it('rejects a logo larger than 2 MB', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->post('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'grande@nova-construtora.test',
        'logo' => UploadedFile::fake()->create('logo.png', 2049, 'image/png'),
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['logo'])
        ->assertJsonPath('errors.logo.0', 'A logo deve ter no máximo 2 MB.');

    expect(Tenant::query()->where('primary_email', 'grande@nova-construtora.test')->exists())->toBeFalse();
});

it('deletes the uploaded logo when tenant creation fails after the upload', function () {
    Storage::fake('r2_public');
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->mock(TenantAdminInviteService::class, function (MockInterface $mock) {
        $mock->shouldReceive('provision')->once()->andThrow(new RuntimeException('provision failed'));
    });

    $this->post('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'cleanup@nova-construtora.test',
        'logo' => UploadedFile::fake()->create('logo.png', 20, 'image/png'),
    ])->assertServerError();

    expect(Tenant::query()->where('primary_email', 'cleanup@nova-construtora.test')->exists())->toBeFalse();
    expect(Storage::disk('r2_public')->allFiles())->toBeEmpty();
});

it('preserves the original exception when logo cleanup also fails', function () {
    $disk = Storage::fake('r2_public');
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->mock(TenantAdminInviteService::class, function (MockInterface $mock) {
        $mock->shouldReceive('provision')->once()->andThrow(new RuntimeException('provision failed'));
    });

    $failingDisk = Mockery::mock($disk)->makePartial();
    $failingDisk->shouldReceive('delete')->once()->andThrow(new RuntimeException('r2 delete failed'));
    Storage::set('r2_public', $failingDisk);

    $this->withoutExceptionHandling();

    expect(fn () => $this->post('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'cleanup-fail@nova-construtora.test',
        'logo' => UploadedFile::fake()->create('logo.png', 20, 'image/png'),
    ]))->toThrow(RuntimeException::class, 'provision failed');
});

it('denies admin routes to non admin', function () {
    Sanctum::actingAs(User::factory()->builder()->create());

    $this->getJson('/api/admin/tenants')->assertForbidden();
});

it('deactivates tenant', function () {
    $tenant = Tenant::factory()->create(['active' => true]);
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $this->putJson("/api/admin/tenants/{$tenant->id}", ['active' => false])
        ->assertOk()
        ->assertJsonPath('active', false);

    $event = assertUserActivity($admin, UserActivityAction::TenantUpdated, $tenant->name, $tenant->id);
    expect($event->message)->toContain('inativa')
        ->and($event->old_values)->toMatchArray(['active' => true])
        ->and($event->new_values)->toMatchArray(['active' => false]);
});

it('shows tenant with users count', function () {
    $tenant = Tenant::factory()->create();
    User::factory()->builder()->for($tenant)->count(2)->create();
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->getJson("/api/admin/tenants/{$tenant->id}")
        ->assertOk()
        ->assertJsonPath('id', $tenant->id)
        ->assertJsonPath('users_count', 2);
});

it('updates tenant name and slug', function () {
    $tenant = Tenant::factory()->create([
        'name' => 'Original',
        'slug' => 'original',
    ]);
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $this->putJson("/api/admin/tenants/{$tenant->id}", [
        'name' => 'Atualizada',
        'slug' => 'atualizada',
    ])
        ->assertOk()
        ->assertJsonPath('name', 'Atualizada')
        ->assertJsonPath('slug', 'atualizada');

    $event = assertUserActivity($admin, UserActivityAction::TenantUpdated, 'Atualizada', $tenant->id);
    expect($event->message)->toContain('slug atualizada')
        ->and($event->old_values)->toMatchArray(['name' => 'Original', 'slug' => 'original'])
        ->and($event->new_values)->toMatchArray(['name' => 'Atualizada', 'slug' => 'atualizada']);
});

it('rejects duplicate slug on update', function () {
    Tenant::factory()->create(['slug' => 'taken']);
    $tenant = Tenant::factory()->create(['slug' => 'mine']);
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->putJson("/api/admin/tenants/{$tenant->id}", ['slug' => 'taken'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['slug']);
});

it('requires authentication for admin tenant routes', function () {
    $tenant = Tenant::factory()->create();

    $this->getJson('/api/admin/tenants')->assertUnauthorized();
    $this->getJson("/api/admin/tenants/{$tenant->id}")->assertUnauthorized();
});
