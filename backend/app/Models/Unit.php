<?php

namespace App\Models;

use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\OpeningType;
use App\Enums\PropertyPosition;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\UnitFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Validation\ValidationException;

#[Fillable([
    'tenant_id',
    'building_id',
    'tower_id',
    'block_id',
    'grid_column',
    'sort_order',
    'floor_id',
    'role',
    'no_garage',
    'garage_floor_id',
    'code',
    'floor',
    'area_m2',
    'private_area_m2',
    'total_area_m2',
    'bedrooms',
    'bathrooms',
    'suites',
    'powder_rooms',
    'balconies',
    'solar_position',
    'sun_period',
    'property_position',
    'ceiling_type',
    'opening_type',
    'flooring_type',
    'price',
    'price_base',
    'price_competence',
    'frozen_price_brl',
    'status',
    'not_sellable',
])]
class Unit extends Model
{
    /** @use HasFactory<UnitFactory> */
    use BelongsToTenant, HasFactory, HasUuids;

    protected $attributes = [
        'status' => 'available',
        'role' => 'habitable',
        'no_garage' => false,
        'sort_order' => 0,
        'not_sellable' => false,
    ];

    protected static function booted(): void
    {
        static::saving(function (Unit $unit): void {
            $hasTower = $unit->tower_id !== null;
            $hasBlock = $unit->block_id !== null;

            if ($hasTower === $hasBlock) {
                throw ValidationException::withMessages([
                    'block_id' => 'A unidade precisa de torre ou de quadra, nunca as duas.',
                ]);
            }
        });
    }

    protected function casts(): array
    {
        return [
            'role' => UnitRole::class,
            'no_garage' => 'boolean',
            'grid_column' => 'integer',
            'sort_order' => 'integer',
            'not_sellable' => 'boolean',
            'status' => UnitStatus::class,
            'area_m2' => 'decimal:2',
            'private_area_m2' => 'decimal:2',
            'total_area_m2' => 'decimal:2',
            'bedrooms' => 'integer',
            'bathrooms' => 'integer',
            'suites' => 'integer',
            'powder_rooms' => 'integer',
            'balconies' => 'integer',
            'solar_position' => SolarPosition::class,
            'sun_period' => SunPeriod::class,
            'property_position' => PropertyPosition::class,
            'ceiling_type' => CeilingType::class,
            'opening_type' => OpeningType::class,
            'flooring_type' => FlooringType::class,
            'price' => 'decimal:2',
            'price_base' => 'decimal:2',
            'price_competence' => 'date',
            'frozen_price_brl' => 'decimal:2',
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

    public function tower(): BelongsTo
    {
        return $this->belongsTo(Tower::class);
    }

    public function block(): BelongsTo
    {
        return $this->belongsTo(Block::class);
    }

    public function plot(): HasOne
    {
        return $this->hasOne(UnitPlot::class);
    }

    public function house(): HasOne
    {
        return $this->hasOne(UnitHouse::class);
    }

    public function floorRecord(): BelongsTo
    {
        return $this->belongsTo(Floor::class, 'floor_id');
    }

    public function garageFloor(): BelongsTo
    {
        return $this->belongsTo(Floor::class, 'garage_floor_id');
    }

    public function garageAssignments(): HasMany
    {
        return $this->hasMany(UnitGarageAssignment::class, 'unit_id');
    }

    public function assignedAsGarage(): HasOne
    {
        return $this->hasOne(UnitGarageAssignment::class, 'garage_unit_id');
    }

    /**
     * Unidade ou vaga que pode entrar em reserva, listagem e catálogo.
     *
     * O pavimento não vendável exclui todas as unidades dele, mesmo quando a unidade não tem a marca própria.
     *
     * @param  Builder<Unit>  $query
     * @return Builder<Unit>
     */
    public function scopeForSale(Builder $query): Builder
    {
        $table = $query->getModel()->getTable();

        return $query
            ->where("{$table}.not_sellable", false)
            ->whereDoesntHave('floorRecord', fn (Builder $floor) => $floor->where('not_sellable', true));
    }

    public function isForSale(): bool
    {
        if ($this->not_sellable) {
            return false;
        }

        if ($this->floor_id === null) {
            return true;
        }

        if ($this->relationLoaded('floorRecord')) {
            return ! ($this->floorRecord?->not_sellable ?? false);
        }

        return ! $this->floorRecord()->where('not_sellable', true)->exists();
    }

    public function isGarage(): bool
    {
        if (! array_key_exists('role', $this->getAttributes())) {
            return false;
        }

        return $this->role === UnitRole::Garage;
    }

    public function hasPrice(): bool
    {
        return $this->price_base !== null || $this->price !== null;
    }

    public function reservation(): HasOne
    {
        return $this->hasOne(Reservation::class);
    }

    public function unitAccess(): HasMany
    {
        return $this->hasMany(UnitAccess::class);
    }

    public function amenities(): BelongsToMany
    {
        return $this->belongsToMany(Amenity::class, 'unit_amenity');
    }
}
