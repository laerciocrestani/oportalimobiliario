<?php

namespace Database\Factories;

use App\Enums\HouseCategory;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\UnitHouse;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<UnitHouse>
 */
class UnitHouseFactory extends Factory
{
    protected $model = UnitHouse::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'unit_id' => Unit::factory(),
            'category' => HouseCategory::House,
            'built_area_m2' => fake()->randomFloat(2, 60, 180),
            'bedrooms' => 2,
            'suites' => 1,
            'bathrooms' => 2,
            'powder_rooms' => 0,
            'balconies' => 1,
            'parking_spaces' => 1,
        ];
    }
}
