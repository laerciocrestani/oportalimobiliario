<?php

/**
 * @see REQ-DAC-002
 * @see REQ-DAC-003
 */
use App\Models\Tenant;
use App\Models\User;
use App\Support\BuilderPermissions;
use Database\Seeders\RolePermissionSeeder;
use Database\Seeders\TenantSeeder;
use Database\Seeders\UserSeeder;

it('gives dations.manage to the alpha owner and not to the commercial seed', function () {
    (new TenantSeeder)->run();
    (new RolePermissionSeeder)->run();
    (new UserSeeder)->run();

    $owner = User::query()->where('email', 'construtora@alpha.demo')->first();
    $commercial = User::query()->where('email', 'comercial@alpha.demo')->first();

    expect($owner)->not->toBeNull()
        ->and($commercial)->not->toBeNull()
        ->and(BuilderPermissions::all())->toContain(BuilderPermissions::MANAGE_DATIONS)
        ->and(BuilderPermissions::labels()[BuilderPermissions::MANAGE_DATIONS])->toBe('Gerir dações')
        ->and(BuilderPermissions::namesFor($owner))->toContain(BuilderPermissions::MANAGE_DATIONS)
        ->and(BuilderPermissions::namesFor($commercial))->not->toContain(BuilderPermissions::MANAGE_DATIONS);
});

it('keeps a builder without dations.manage when the permission is omitted', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions([
        BuilderPermissions::VIEW_BUILDINGS,
    ])->for($tenant)->create();

    expect(BuilderPermissions::namesFor($user))->not->toContain(BuilderPermissions::MANAGE_DATIONS);
});
