<?php

namespace App\Models;

use App\Enums\DationEncumbrance;
use App\Enums\DationKind;
use App\Enums\DationOccupancy;
use App\Enums\DationTopography;
use App\Tenancy\Concerns\BelongsToTenant;
use Database\Factories\DationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'tenant_id',
    'kind',
    'price_brl',
    'zip',
    'street',
    'number',
    'complement',
    'neighborhood',
    'city',
    'state',
    'occupancy',
    'encumbrance',
    'encumbrance_notes',
    'registry_number',
    'previous_owner_name',
    'previous_owner_cpf',
    'land_area_m2',
    'built_area_m2',
    'private_area_m2',
    'topography',
    'walled',
    'bedrooms',
    'suites',
    'bathrooms',
    'parking_spaces',
    'floor_number',
    'condominium_name',
    'description',
    'published',
    'published_at',
])]
class Dation extends Model
{
    /** @use HasFactory<DationFactory> */
    use BelongsToTenant, HasFactory, HasUuids;

    protected $attributes = [
        'published' => false,
    ];

    protected function casts(): array
    {
        return [
            'kind' => DationKind::class,
            'price_brl' => 'decimal:2',
            'occupancy' => DationOccupancy::class,
            'encumbrance' => DationEncumbrance::class,
            'land_area_m2' => 'decimal:2',
            'built_area_m2' => 'decimal:2',
            'private_area_m2' => 'decimal:2',
            'topography' => DationTopography::class,
            'walled' => 'boolean',
            'bedrooms' => 'integer',
            'suites' => 'integer',
            'bathrooms' => 'integer',
            'parking_spaces' => 'integer',
            'floor_number' => 'integer',
            'published' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function amenities(): BelongsToMany
    {
        return $this->belongsToMany(Amenity::class, 'dation_amenity');
    }

    public function media(): HasMany
    {
        return $this->hasMany(DationMedia::class)->orderBy('sort_order')->orderBy('id');
    }

    public function coverMedia(): HasOne
    {
        return $this->hasOne(DationMedia::class)->ofMany([
            'sort_order' => 'min',
            'id' => 'min',
        ]);
    }

    public function listLabel(): string
    {
        $type = $this->kind?->label() ?? 'Imóvel';
        $neighborhood = trim((string) $this->neighborhood);
        $city = trim((string) $this->city);

        if ($neighborhood !== '' && $city !== '') {
            return "{$type} no bairro {$neighborhood} em {$city}";
        }

        if ($city !== '') {
            return "{$type} em {$city}";
        }

        if ($neighborhood !== '') {
            return "{$type} no bairro {$neighborhood}";
        }

        return $type;
    }

    public function addressIsComplete(): bool
    {
        $zip = preg_replace('/\D/', '', (string) $this->zip) ?? '';

        return strlen($zip) === 8
            && $this->addressPartFilled('street')
            && $this->addressPartFilled('number')
            && $this->addressPartFilled('neighborhood')
            && $this->addressPartFilled('city')
            && preg_match('/^[A-Za-z]{2}$/', trim((string) $this->state)) === 1;
    }

    private function addressPartFilled(string $attribute): bool
    {
        return trim((string) $this->getAttribute($attribute)) !== '';
    }
}
