<?php

namespace App\Policies;

use App\Models\Dation;
use App\Models\User;
use App\Policies\Concerns\AuthorizesBuilderTenant;
use App\Support\BuilderPermissions;

/**
 * @see REQ-DAC-001
 * @see REQ-DAC-002
 */
class DationPolicy
{
    use AuthorizesBuilderTenant;

    public function viewAny(User $user): bool
    {
        return $user->can(BuilderPermissions::MANAGE_DATIONS);
    }

    public function view(User $user, Dation $dation): bool
    {
        return $user->can(BuilderPermissions::MANAGE_DATIONS)
            && $this->sameTenant($user, $dation);
    }

    public function create(User $user): bool
    {
        return $user->can(BuilderPermissions::MANAGE_DATIONS);
    }

    public function update(User $user, Dation $dation): bool
    {
        return $user->can(BuilderPermissions::MANAGE_DATIONS)
            && $this->sameTenant($user, $dation);
    }

    public function delete(User $user, Dation $dation): bool
    {
        return $user->can(BuilderPermissions::MANAGE_DATIONS)
            && $this->sameTenant($user, $dation);
    }
}
