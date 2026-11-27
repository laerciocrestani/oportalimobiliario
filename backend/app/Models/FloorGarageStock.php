<?php

namespace App\Models;

use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\FloorGarageStockFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'tenant_id',
    'floor_id',
    'garage_floor_id',
])]
class FloorGarageStock extends Model
{
    /** @use HasFactory<FloorGarageStockFactory> */
    use BelongsToTenant, HasFactory, HasUuids;

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function floor(): BelongsTo
    {
        return $this->belongsTo(Floor::class, 'floor_id');
    }

    public function garageFloor(): BelongsTo
    {
        return $this->belongsTo(Floor::class, 'garage_floor_id');
    }
}
