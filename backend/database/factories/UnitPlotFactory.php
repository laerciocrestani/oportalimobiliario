<?php

namespace Database\Factories;

use App\Models\Tenant;
use App\Models\Unit;
use App\Models\UnitPlot;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<UnitPlot>
 */
class UnitPlotFactory extends Factory
{
    protected $model = UnitPlot::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'unit_id' => Unit::factory(),
            'area_m2' => fake()->randomFloat(2, 150, 450),
            'frontage_m' => fake()->randomFloat(2, 8, 20),
            'rear_m' => fake()->randomFloat(2, 8, 20),
            'left_side_m' => fake()->randomFloat(2, 20, 40),
            'right_side_m' => fake()->randomFloat(2, 20, 40),
            'corner' => false,
        ];
    }
}
