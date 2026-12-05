<?php

namespace App\Models;

use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\UnitPlotFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'tenant_id',
    'unit_id',
    'area_m2',
    'frontage_m',
    'rear_m',
    'left_side_m',
    'right_side_m',
    'corner',
])]
class UnitPlot extends Model
{
    /** @use HasFactory<UnitPlotFactory> */
    use BelongsToTenant, HasFactory, HasUuids;

    protected $attributes = [
        'corner' => false,
    ];

    protected function casts(): array
    {
        return [
            'area_m2' => 'decimal:2',
            'frontage_m' => 'decimal:2',
            'rear_m' => 'decimal:2',
            'left_side_m' => 'decimal:2',
            'right_side_m' => 'decimal:2',
            'corner' => 'boolean',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class);
    }
}
