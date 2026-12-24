<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantAdminInviteService;
use App\Services\UserActivityCatalog;
use App\Support\BuilderPermissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;
use Illuminate\Validation\Rule;

/**
 * @see REQ-ADM-001
 * @see REQ-ADM-002
 * @see REQ-ADM-003
 * @see REQ-ADM-007
 * @see REQ-LOG-003
 */
class TenantController extends Controller
{
    public function __construct(
        private readonly UserActivityCatalog $activityCatalog,
        private readonly TenantAdminInviteService $adminInvites,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $tenants = Tenant::query()
            ->orderBy('name')
            ->paginate($request->integer('per_page', 15));

        return response()->json($tenants);
    }

    public function store(Request $request): JsonResponse
    {
        $emailInput = $request->input('email');
        if (is_string($emailInput)) {
            $request->merge([
                'email' => strtolower(trim($emailInput)),
            ]);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email', 'unique:tenants,primary_email'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:tenants,slug'],
            'active' => ['sometimes', 'boolean'],
            'logo' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'name.required' => 'Informe o nome da construtora.',
            'email.required' => 'Informe o e-mail principal.',
            'email.email' => 'Informe um e-mail válido.',
            'email.unique' => 'Este e-mail já está em uso.',
            'logo.image' => 'Envie uma imagem PNG, JPG ou WebP.',
            'logo.mimes' => 'Envie uma imagem PNG, JPG ou WebP.',
            'logo.max' => 'A logo deve ter no máximo 2 MB.',
        ]);

        $email = $data['email'];
        $logo = $request->file('logo');
        unset($data['email'], $data['logo']);
        $data['primary_email'] = $email;

        if (! isset($data['slug']) || $data['slug'] === '') {
            $data['slug'] = Str::slug($data['name']).'-'.Str::lower(Str::random(4));
        }

        $storedLogo = null;

        try {
            $tenant = DB::transaction(function () use ($request, $data, $email, $logo, &$storedLogo): Tenant {
                $tenant = Tenant::query()->create($data);
                $storedLogo = $this->storeLogo($tenant, $logo);

                if ($storedLogo !== null) {
                    $tenant->update(['logo_path' => $storedLogo]);
                }

                $invite = $this->adminInvites->provision($tenant, $email);
                $this->activityCatalog->recordTenantCreated($request->user(), $tenant->fresh() ?? $tenant);
                $this->adminInvites->send($invite);

                return $tenant->fresh() ?? $tenant;
            });
        } catch (Throwable $exception) {
            if (is_string($storedLogo) && $storedLogo !== '') {
                try {
                    Storage::disk('r2_public')->delete($storedLogo);
                } catch (Throwable $cleanupException) {
                    report($cleanupException);
                }
            }

            throw $exception;
        }

        return response()->json($tenant, 201);
    }

    public function show(Tenant $tenant): JsonResponse
    {
        return response()->json($tenant->loadCount('users'));
    }

    public function update(Request $request, Tenant $tenant): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'slug' => ['sometimes', 'string', 'max:255', Rule::unique('tenants', 'slug')->ignore($tenant->id)],
            'active' => ['sometimes', 'boolean'],
        ]);

        if ($data === []) {
            return response()->json($tenant);
        }

        $oldValues = $tenant->only(array_keys($data));
        $tenant->update($data);
        $fresh = $tenant->fresh() ?? $tenant;

        $this->activityCatalog->recordTenantUpdated($request->user(), $fresh, $oldValues, $data);

        return response()->json($fresh);
    }

    public function users(Tenant $tenant): JsonResponse
    {
        $members = User::query()
            ->where('tenant_id', $tenant->id)
            ->where('role', 'builder')
            ->orderBy('name')
            ->get()
            ->map(fn (User $member) => $this->formatBuilderMember($member));

        return response()->json($members);
    }

    public function impersonate(Request $request, Tenant $tenant): JsonResponse
    {
        if (! $tenant->active) {
            return response()->json(['message' => 'Tenant is inactive.'], 422);
        }

        $data = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $user = User::query()->findOrFail($data['user_id']);

        if ($user->role !== 'builder' || $user->tenant_id !== $tenant->id) {
            return response()->json(['message' => 'Invalid builder user for this tenant.'], 422);
        }

        $code = Str::uuid()->toString();

        Cache::put("impersonate:{$code}", [
            'user_id' => $user->id,
            'admin_id' => $request->user()->id,
            'tenant_id' => $tenant->id,
        ], 60);

        $builderUrl = rtrim((string) config('opim.frontend_urls.builder'), '/');

        return response()->json([
            'redirect_url' => "{$builderUrl}/auth/impersonate?code={$code}",
            'expires_in' => 60,
        ]);
    }

    private function storeLogo(Tenant $tenant, ?UploadedFile $logo): ?string
    {
        if ($logo === null) {
            return null;
        }

        $extension = strtolower($logo->guessExtension() ?: 'png');
        $path = Storage::disk('r2_public')->putFileAs(
            "tenants/{$tenant->id}",
            $logo,
            "logo.{$extension}",
        );

        if (! is_string($path) || $path === '') {
            abort(422, 'Não foi possível salvar a logo.');
        }

        return $path;
    }

    /**
     * @return array<string, mixed>
     */
    private function formatBuilderMember(User $member): array
    {
        return [
            'id' => $member->id,
            'name' => $member->name,
            'email' => $member->email,
            'permissions' => BuilderPermissions::namesFor($member),
        ];
    }
}
