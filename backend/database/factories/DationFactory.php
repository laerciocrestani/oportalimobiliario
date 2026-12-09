<?php

namespace Database\Factories;

use App\Models\Dation;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Dation>
 */
class DationFactory extends Factory
{
    protected $model = Dation::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'published' => false,
        ];
    }
}
