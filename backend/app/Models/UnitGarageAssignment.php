<?php

namespace App\Models;

use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\UnitGarageAssignmentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'tenant_id',
    'unit_id',
    'garage_unit_id',
])]
class UnitGarageAssignment extends Model
{
    /** @use HasFactory<UnitGarageAssignmentFactory> */
    use BelongsToTenant, HasFactory, HasUuids;

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id');
    }

    public function garageUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'garage_unit_id');
    }
}
