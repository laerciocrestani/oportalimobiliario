<?php

namespace App\Models;

use App\Casts\MonthCast;
use App\Enums\BlockNaming;
use App\Enums\BuildingCategory;
use App\Enums\BuildingForm;
use App\Enums\BuildingMediaCategory;
use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\OpeningType;
use App\Enums\PriceMode;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Enums\UnitStatus;
use App\Models\Concerns\ComputesUnitsSummary;
use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\BuildingFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'tenant_id',
    'name',
    'category',
    'form',
    'slug',
    'zip',
    'street',
    'number',
    'complement',
    'neighborhood',
    'description',
    'city',
    'state',
    'ceiling_type',
    'opening_type',
    'flooring_type',
    'solar_position',
    'sun_period',
    'published',
    'deactivated_at',
    'price_mode',
    'block_naming',
    'wizard_step',
    'wizard_completed_at',
    'seo_title',
    'seo_description',
    'delivery_month',
    'ready_to_move',
])]
class Building extends Model
{
    /** @use HasFactory<BuildingFactory> */
    use BelongsToTenant, ComputesUnitsSummary, HasFactory, HasUuids;

    protected $attributes = [
        'category' => 'residential',
        'form' => 'vertical',
        'price_mode' => 'incc',
        'block_naming' => 'letters',
        'ready_to_move' => false,
    ];

    protected function casts(): array
    {
        return [
            'published' => 'boolean',
            'deactivated_at' => 'datetime',
            'category' => BuildingCategory::class,
            'form' => BuildingForm::class,
            'price_mode' => PriceMode::class,
            'block_naming' => BlockNaming::class,
            'wizard_step' => 'integer',
            'wizard_completed_at' => 'datetime',
            'ceiling_type' => CeilingType::class,
            'opening_type' => OpeningType::class,
            'flooring_type' => FlooringType::class,
            'solar_position' => SolarPosition::class,
            'sun_period' => SunPeriod::class,
            'delivery_month' => MonthCast::class,
            'ready_to_move' => 'boolean',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function towers(): HasMany
    {
        return $this->hasMany(Tower::class);
    }

    public function blocks(): HasMany
    {
        return $this->hasMany(Block::class);
    }

    public function units(): HasMany
    {
        return $this->hasMany(Unit::class);
    }

    public function accessRequests(): HasMany
    {
        return $this->hasMany(BrokerAccessRequest::class);
    }

    public function amenities(): BelongsToMany
    {
        return $this->belongsToMany(Amenity::class, 'building_amenity');
    }

    public function media(): HasMany
    {
        return $this->hasMany(BuildingMedia::class);
    }

    /**
     * Unidade disponível de menor preço.
     *
     * Não usa ofMany(): o desempate agrega MAX(id) e o PostgreSQL não tem max(uuid).
     */
    public function cheapestAvailableUnit(): HasOne
    {
        $table = (new Unit)->getTable();

        $floors = (new Floor)->getTable();

        return $this->hasOne(Unit::class)
            ->where("{$table}.status", UnitStatus::Available)
            ->where("{$table}.not_sellable", false)
            ->whereNotNull("{$table}.price")
            ->whereRaw(
                "{$table}.id = (
                    select cheapest.id
                    from {$table} as cheapest
                    where cheapest.building_id = {$table}.building_id
                      and cheapest.status = ?
                      and cheapest.not_sellable = ?
                      and cheapest.price is not null
                      and not exists (
                          select 1
                          from {$floors} as blocked_floor
                          where blocked_floor.id = cheapest.floor_id
                            and blocked_floor.not_sellable = ?
                      )
                    order by cheapest.price asc, cheapest.id asc
                    limit 1
                )",
                [UnitStatus::Available->value, false, true],
            );
    }

    public function publicCoverMedia(): HasOne
    {
        return $this->hasOne(BuildingMedia::class)->ofMany(
            ['sort_order' => 'min', 'id' => 'min'],
            fn (Builder $query) => $query
                ->where('published', true)
                ->whereIn('category', BuildingMediaCategory::publicCategories())
                ->where('mime_type', 'like', 'image/%'),
        );
    }

    public function coverMedia(): HasOne
    {
        return $this->hasOne(BuildingMedia::class)->ofMany(
            ['sort_order' => 'min', 'id' => 'min'],
            fn (Builder $query) => $query->where('mime_type', 'like', 'image/%'),
        );
    }
}
