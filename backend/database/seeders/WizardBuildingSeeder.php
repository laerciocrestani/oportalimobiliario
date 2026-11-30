<?php

namespace Database\Seeders;

use App\Enums\BuildingCategory;
use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\FloorKind;
use App\Enums\OpeningType;
use App\Enums\PropertyPosition;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Models\Amenity;
use App\Models\Building;
use App\Models\Floor;
use App\Models\Tenant;
use App\Models\Tower;
use App\Models\Unit;
use App\Services\AmenityAssignmentService;
use App\Services\BuildingStructureService;
use App\Services\BuildingUnitGridService;
use App\Tenancy\TenantContext;
use Illuminate\Database\Seeder;

/**
 * Demo building created through the wizard services (structure + unit-grid).
 *
 * @see REQ-WIZ-017
 * @see REQ-WZR-002
 * @see REQ-WZR-006
 * @see REQ-WZR-011
 * @see REQ-PAV-014
 */
class WizardBuildingSeeder extends Seeder
{
    public const SLUG = 'residencial-bosque';

    public const NAME = 'Residencial Bosque';

    public const PRICE_COMPETENCE = '2026-02-01';

    public function run(): void
    {
        $tenant = Tenant::query()->where('slug', 'construtora-alpha')->first();

        if ($tenant === null) {
            return;
        }

        $building = Building::query()->firstOrCreate(
            ['tenant_id' => $tenant->id, 'slug' => self::SLUG],
            [
                'name' => self::NAME,
                'description' => 'Lançamento demo gerado pelo wizard, com preço-base em INCC-M.',
                'city' => 'São Paulo',
                'state' => 'SP',
                'published' => false,
                'wizard_step' => 1,
                'seo_title' => 'Residencial Bosque — Lançamento SP',
                'seo_description' => 'Empreendimento demo do wizard com preço corrigido pelo INCC-M.',
            ],
        );

        if ($building->published || $building->wizard_completed_at !== null) {
            $this->ensureGarageInventory($building);

            return;
        }

        TenantContext::set($tenant->id);

        try {
            $this->seedDraft($building);
        } finally {
            TenantContext::forget();
        }
    }

    /**
     * Backfill garage spots on an already-published Bosque without rewriting structure.
     */
    private function ensureGarageInventory(Building $building): void
    {
        $tower = $building->towers()->orderBy('sort_order')->first();

        if ($tower === null) {
            return;
        }

        $floor = Floor::query()->firstOrCreate(
            ['tower_id' => $tower->id, 'number' => -1],
            [
                'tenant_id' => $building->tenant_id,
                'kind' => FloorKind::Garage,
                'customized' => false,
            ],
        );

        if ($floor->kind !== FloorKind::Garage) {
            $floor->update(['kind' => FloorKind::Garage]);
        }

        foreach ([
            ['code' => 'S1-01', 'private_area_m2' => 12.5, 'price' => 45000],
            ['code' => 'S1-02', 'private_area_m2' => 13.0, 'price' => 48000],
        ] as $spot) {
            $spotUnit = Unit::query()->firstOrCreate(
                ['tower_id' => $tower->id, 'code' => $spot['code']],
                [
                    'tenant_id' => $building->tenant_id,
                    'building_id' => $building->id,
                    'floor_id' => $floor->id,
                    'floor' => -1,
                    'private_area_m2' => $spot['private_area_m2'],
                    'area_m2' => null,
                    'price' => $spot['price'],
                    'price_base' => $spot['price'],
                    'price_competence' => self::PRICE_COMPETENCE,
                    'status' => UnitStatus::Available,
                    'role' => UnitRole::Garage,
                ],
            );

            if ($spotUnit->role !== UnitRole::Garage) {
                $spotUnit->update(['role' => UnitRole::Garage]);
            }
        }
    }

    private function seedDraft(Building $building): void
    {
        $building->update([
            'category' => BuildingCategory::Mixed,
            'name' => self::NAME,
            'zip' => '01310100',
            'street' => 'Avenida Paulista',
            'number' => '1578',
            'complement' => 'Térreo',
            'neighborhood' => 'Bela Vista',
            'city' => 'São Paulo',
            'state' => 'SP',
            'ceiling_type' => CeilingType::Plaster,
            'opening_type' => OpeningType::Aluminum,
            'flooring_type' => FlooringType::Porcelain,
            'solar_position' => SolarPosition::North,
            'sun_period' => SunPeriod::Morning,
            'description' => 'Lançamento demo gerado pelo wizard, com subsolo de garagem, loja e vaga no hall e andares a partir do 2.',
            'seo_title' => 'Residencial Bosque — Lançamento SP',
            'seo_description' => 'Empreendimento demo do wizard com preço corrigido pelo INCC-M.',
            'wizard_step' => max((int) $building->wizard_step, 1),
        ]);

        app(AmenityAssignmentService::class)->syncBuilding(
            $building,
            Amenity::query()
                ->whereIn('slug', ['piscina', 'academia', 'agua-quente'])
                ->pluck('id')
                ->all(),
        );

        $building = app(BuildingStructureService::class)->replace($building, [
            [
                'name' => 'Torre A',
                'reference_floor' => 2,
                'floors' => [
                    ['number' => -1, 'kind' => 'garage'],
                    ['number' => 0, 'kind' => 'hall', 'garage_floor_numbers' => [-1]],
                    ['number' => 2, 'kind' => 'residential', 'garage_floor_numbers' => [-1]],
                    ['number' => 3, 'kind' => 'residential', 'garage_floor_numbers' => [-1]],
                ],
            ],
        ]);

        $tower = $building->towers->first();

        if ($tower === null) {
            return;
        }

        app(BuildingUnitGridService::class)->replace($building, [
            $this->unitGrid($tower),
        ]);

        $building->update([
            'published' => true,
            'wizard_step' => 3,
            'wizard_completed_at' => now(),
        ]);
    }

    /**
     * @return array{id: int, reference_floor: int, floors: list<array<string, mixed>>}
     */
    private function unitGrid(Tower $tower): array
    {
        $closetId = Amenity::query()->where('slug', 'closet')->value('id');

        return [
            'id' => $tower->id,
            'reference_floor' => 2,
            'floors' => [
                [
                    'number' => -1,
                    'kind' => 'garage',
                    'customized' => false,
                    'units' => [
                        $this->garageSpot('S1-01', 12.5, 45000),
                        $this->garageSpot('S1-02', 13.0, 48000),
                    ],
                ],
                [
                    'number' => 0,
                    'kind' => 'hall',
                    'customized' => false,
                    'units' => [
                        [
                            ...$this->shop('101', 38.0, 210000),
                            'role' => UnitRole::Habitable->value,
                            'assigned_garage_codes' => ['S1-01'],
                        ],
                        [
                            ...$this->shop('102', 42.0, 240000),
                            'role' => UnitRole::Habitable->value,
                        ],
                        [
                            ...$this->garageSpot('V01', 12.0, 32000),
                            'role' => UnitRole::Garage->value,
                        ],
                    ],
                ],
                [
                    'number' => 2,
                    'kind' => 'residential',
                    'customized' => false,
                    'units' => $this->clonedApartments(2),
                ],
                [
                    'number' => 3,
                    'kind' => 'residential',
                    'customized' => true,
                    'units' => $this->clonedApartments(3, [
                        [
                            'price_base' => 620000,
                            'area_m2' => 95.0,
                            'total_area_m2' => 110.0,
                            'amenity_ids' => $closetId === null ? [] : [$closetId],
                        ],
                        ['price_base' => 540000],
                    ]),
                ],
            ],
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $overrides
     * @return list<array<string, mixed>>
     */
    private function clonedApartments(int $floor, array $overrides = []): array
    {
        return [
            $this->typicalUnit("{$floor}01", $overrides[0] ?? []),
            $this->typicalUnit("{$floor}02", [
                'price_base' => 495000,
                'area_m2' => 78.0,
                'total_area_m2' => 90.0,
                'bedrooms' => 3,
                'suites' => 2,
                ...($overrides[1] ?? []),
            ]),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function garageSpot(string $code, float $area, float $priceBase): array
    {
        return [
            'code' => $code,
            'private_area_m2' => $area,
            'price_base' => $priceBase,
            'price_competence' => self::PRICE_COMPETENCE,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function shop(string $code, float $area, float $priceBase): array
    {
        return [
            'code' => $code,
            'price_base' => $priceBase,
            'price_competence' => self::PRICE_COMPETENCE,
            'area_m2' => $area,
            'total_area_m2' => $area,
            'bedrooms' => 0,
            'bathrooms' => 1,
            'suites' => 0,
            'powder_rooms' => 1,
            'balconies' => 0,
            'property_position' => PropertyPosition::Front->value,
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function typicalUnit(string $code, array $overrides = []): array
    {
        return [
            'code' => $code,
            'price_base' => 480000,
            'price_competence' => self::PRICE_COMPETENCE,
            'area_m2' => 72.5,
            'total_area_m2' => 84.0,
            'bedrooms' => 2,
            'bathrooms' => 2,
            'suites' => 1,
            'powder_rooms' => 0,
            'balconies' => 1,
            'property_position' => PropertyPosition::Front->value,
            ...$overrides,
        ];
    }
}
