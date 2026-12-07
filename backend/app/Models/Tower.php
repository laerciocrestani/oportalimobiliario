<?php

namespace App\Models;

use App\Casts\MonthCast;
use App\Models\Concerns\ComputesUnitsSummary;
use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\TowerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'tenant_id',
    'building_id',
    'name',
    'sort_order',
    'floors_count',
    'reference_floor',
    'delivery_month',
    'ready_to_move',
])]
class Tower extends Model
{
    /** @use HasFactory<TowerFactory> */
    use BelongsToTenant, ComputesUnitsSummary, HasFactory, HasUuids;

    protected $attributes = [
        'sort_order' => 0,
        'floors_count' => 0,
        'reference_floor' => null,
        'ready_to_move' => false,
    ];

    protected function casts(): array
    {
        return [
            'floors_count' => 'integer',
            'reference_floor' => 'integer',
            'delivery_month' => MonthCast::class,
            'ready_to_move' => 'boolean',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function building(): BelongsTo
    {
        return $this->belongsTo(Building::class);
    }

    public function floors(): HasMany
    {
        return $this->hasMany(Floor::class)->orderBy('number');
    }

    public function units(): HasMany
    {
        return $this->hasMany(Unit::class);
    }
}
