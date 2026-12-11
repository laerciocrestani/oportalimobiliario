<?php

namespace App\Services;

use App\Mail\TenantAdminInviteMail;
use App\Models\Tenant;
use App\Models\TenantAdminInvite;
use App\Models\User;
use App\Support\BuilderPermissions;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class TenantAdminInviteService
{
    public function provision(Tenant $tenant, string $email): TenantAdminInvite
    {
        $user = User::query()->create([
            'name' => $tenant->name,
            'email' => $email,
            'password' => Str::password(40),
            'role' => 'builder',
            'tenant_id' => $tenant->id,
            'email_verified_at' => null,
        ]);

        BuilderPermissions::assign($user, BuilderPermissions::all());

        return TenantAdminInvite::query()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $user->id,
            'email' => $email,
            'token' => Str::random(48),
            'expires_at' => now()->addDays(7),
        ]);
    }

    public function send(TenantAdminInvite $invite): void
    {
        $invite->loadMissing('tenant');

        Mail::to($invite->email)->queue(
            (new TenantAdminInviteMail(
                tenantName: $invite->tenant->name,
                email: $invite->email,
                setupUrl: $this->setupUrl($invite),
                expiresAt: $invite->expires_at->timezone('America/Sao_Paulo')->format('d/m/Y H:i'),
            ))->afterCommit(),
        );
    }

    public function setupUrl(TenantAdminInvite $invite): string
    {
        $base = rtrim((string) config('opim.frontend_urls.builder'), '/');

        return "{$base}/setup/{$invite->token}";
    }

    /**
     * @return array{
     *     name: string,
     *     email: string,
     *     tenant_name: string,
     *     status: string,
     *     expires_at: string
     * }
     */
    public function preview(string $token): array
    {
        $invite = $this->findByToken($token);

        return [
            'name' => $invite->user->name,
            'email' => $invite->email,
            'tenant_name' => $invite->tenant->name,
            'status' => $this->status($invite),
            'expires_at' => $invite->expires_at->toIso8601String(),
        ];
    }

    /**
     * @return array{
     *     token: string,
     *     user: array{id: int, name: string, email: string, role: string, tenant_id: int|null}
     * }
     */
    public function accept(string $token, string $name, string $password): array
    {
        $invite = TenantAdminInvite::query()
            ->with(['tenant', 'user'])
            ->where('token', $token)
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->first();

        if ($invite === null) {
            throw ValidationException::withMessages([
                'token' => ['Link inválido ou expirado.'],
            ]);
        }

        $user = $invite->user;
        $user->update([
            'name' => $name,
            'password' => $password,
            'email_verified_at' => $user->email_verified_at ?? now(),
        ]);

        $invite->update(['accepted_at' => now()]);

        $fresh = $user->fresh() ?? $user;

        return [
            'token' => $fresh->createToken('api')->plainTextToken,
            'user' => [
                'id' => $fresh->id,
                'name' => $fresh->name,
                'email' => $fresh->email,
                'role' => $fresh->role,
                'tenant_id' => $fresh->tenant_id,
            ],
        ];
    }

    public function status(TenantAdminInvite $invite): string
    {
        if ($invite->accepted_at !== null) {
            return 'accepted';
        }

        if ($invite->expires_at->isPast()) {
            return 'expired';
        }

        return 'pending';
    }

    private function findByToken(string $token): TenantAdminInvite
    {
        $invite = TenantAdminInvite::query()
            ->with(['tenant', 'user'])
            ->where('token', $token)
            ->first();

        if ($invite === null) {
            throw ValidationException::withMessages([
                'token' => ['Link inválido ou expirado.'],
            ]);
        }

        return $invite;
    }
}
