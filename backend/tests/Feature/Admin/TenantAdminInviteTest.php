<?php

/**
 * @see REQ-ADM-007
 */

use App\Mail\TenantAdminInviteMail;
use App\Models\TenantAdminInvite;
use App\Models\User;
use App\Support\BuilderPermissions;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;

it('creates the builder admin and emails a password setup link', function () {
    Mail::fake();
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->postJson('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'Gestor@Nova.Test',
    ])
        ->assertCreated()
        ->assertJsonPath('primary_email', 'gestor@nova.test')
        ->assertJsonPath('name', 'Nova Construtora');

    $user = User::query()->where('email', 'gestor@nova.test')->first();
    $invite = TenantAdminInvite::query()->where('email', 'gestor@nova.test')->first();

    expect($user)->not->toBeNull()
        ->and($user->role)->toBe('builder')
        ->and($user->tenant_id)->not->toBeNull()
        ->and($user->email_verified_at)->toBeNull()
        ->and(BuilderPermissions::namesFor($user))->toEqualCanonicalizing(BuilderPermissions::all())
        ->and($invite)->not->toBeNull()
        ->and($invite->user_id)->toBe($user->id)
        ->and($invite->accepted_at)->toBeNull();

    Mail::assertQueued(TenantAdminInviteMail::class, function (TenantAdminInviteMail $mail) use ($invite): bool {
        return $mail->hasTo('gestor@nova.test')
            && str_contains($mail->setupUrl, '/setup/'.$invite->token);
    });
});

it('requires a primary email when creating a tenant', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->postJson('/api/admin/tenants', [
        'name' => 'Sem e-mail',
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);
});

it('rejects a primary email that already belongs to a user', function () {
    Mail::fake();
    User::factory()->create(['email' => 'existente@demo.test']);
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->postJson('/api/admin/tenants', [
        'name' => 'Outra Construtora',
        'email' => 'existente@demo.test',
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);

    Mail::assertNothingOutgoing();
});

it('lets the invited admin set a password and sign in', function () {
    Mail::fake();
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->postJson('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'gestor@nova.test',
    ])->assertCreated();

    $invite = TenantAdminInvite::query()->where('email', 'gestor@nova.test')->firstOrFail();

    $this->getJson('/api/builder/setup/preview?token='.$invite->token)
        ->assertOk()
        ->assertJsonPath('email', 'gestor@nova.test')
        ->assertJsonPath('tenant_name', 'Nova Construtora')
        ->assertJsonPath('status', 'pending');

    $this->postJson('/api/auth/login', [
        'email' => 'gestor@nova.test',
        'password' => 'senha-segura-1',
    ])->assertUnprocessable();

    $this->postJson('/api/builder/setup/accept', [
        'token' => $invite->token,
        'name' => 'Ana Gestora',
        'password' => 'senha-segura-1',
    ])
        ->assertOk()
        ->assertJsonPath('user.name', 'Ana Gestora')
        ->assertJsonPath('user.email', 'gestor@nova.test')
        ->assertJsonPath('user.role', 'builder')
        ->assertJsonStructure(['token']);

    $user = User::query()->where('email', 'gestor@nova.test')->firstOrFail();

    expect($user->name)->toBe('Ana Gestora')
        ->and($user->email_verified_at)->not->toBeNull()
        ->and($invite->fresh()->accepted_at)->not->toBeNull();

    $this->postJson('/api/auth/login', [
        'email' => 'gestor@nova.test',
        'password' => 'senha-segura-1',
    ])->assertOk();

    $this->postJson('/api/builder/setup/accept', [
        'token' => $invite->token,
        'name' => 'Ana Gestora',
        'password' => 'outra-senha-123',
    ])->assertUnprocessable();
});

it('rejects an expired tenant admin setup link', function () {
    Mail::fake();
    Sanctum::actingAs(User::factory()->admin()->create());

    $this->postJson('/api/admin/tenants', [
        'name' => 'Nova Construtora',
        'email' => 'gestor@nova.test',
    ])->assertCreated();

    $invite = TenantAdminInvite::query()->where('email', 'gestor@nova.test')->firstOrFail();
    $invite->update(['expires_at' => now()->subMinute()]);

    $this->getJson('/api/builder/setup/preview?token='.$invite->token)
        ->assertOk()
        ->assertJsonPath('status', 'expired');

    $this->postJson('/api/builder/setup/accept', [
        'token' => $invite->token,
        'name' => 'Ana Gestora',
        'password' => 'senha-segura-1',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['token']);
});

it('rejects an unknown tenant admin setup token', function () {
    $this->getJson('/api/builder/setup/preview?token=inexistente')
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['token']);
});
