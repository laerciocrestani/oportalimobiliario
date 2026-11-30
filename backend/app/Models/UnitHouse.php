<?php

namespace App\Models;

use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\HouseCategory;
use App\Enums\OpeningType;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\UnitHouseFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'tenant_id',
    'unit_id',
    'category',
    'built_area_m2',
    'bedrooms',
    'suites',
    'bathrooms',
    'powder_rooms',
    'balconies',
    'parking_spaces',
    'solar_position',
    'sun_period',
    'ceiling_type',
    'opening_type',
    'flooring_type',
])]
class UnitHouse extends Model
{
    /** @use HasFactory<UnitHouseFactory> */
    use BelongsToTenant, HasFactory, HasUuids;

    protected function casts(): array
    {
        return [
            'category' => HouseCategory::class,
            'built_area_m2' => 'decimal:2',
            'bedrooms' => 'integer',
            'suites' => 'integer',
            'bathrooms' => 'integer',
            'powder_rooms' => 'integer',
            'balconies' => 'integer',
            'parking_spaces' => 'integer',
            'solar_position' => SolarPosition::class,
            'sun_period' => SunPeriod::class,
            'ceiling_type' => CeilingType::class,
            'opening_type' => OpeningType::class,
            'flooring_type' => FlooringType::class,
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
