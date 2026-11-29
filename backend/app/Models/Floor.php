<?php

namespace App\Models;

use App\Enums\FloorKind;
use App\Enums\FloorUnitType;
use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\FloorFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'tenant_id',
    'tower_id',
    'number',
    'kind',
    'unit_type',
    'customized',
    'not_sellable',
])]
class Floor extends Model
{
    /** @use HasFactory<FloorFactory> */
    use BelongsToTenant, HasFactory, HasUuids;

    protected $attributes = [
        'kind' => 'residential',
        'customized' => false,
        'not_sellable' => false,
    ];

    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'kind' => FloorKind::class,
            'unit_type' => FloorUnitType::class,
            'customized' => 'boolean',
            'not_sellable' => 'boolean',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function tower(): BelongsTo
    {
        return $this->belongsTo(Tower::class);
    }

    public function units(): HasMany
    {
        return $this->hasMany(Unit::class);
    }

    public function stockLinks(): HasMany
    {
        return $this->hasMany(FloorGarageStock::class, 'floor_id');
    }

    public function stockConsumers(): HasMany
    {
        return $this->hasMany(FloorGarageStock::class, 'garage_floor_id');
    }
}
