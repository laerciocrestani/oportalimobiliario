<?php

namespace Database\Factories;

use App\Models\Dation;
use App\Models\DationMedia;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DationMedia>
 */
class DationMediaFactory extends Factory
{
    protected $model = DationMedia::class;

    public function definition(): array
    {
        return [
            'dation_id' => Dation::factory(),
            'path' => 'dations/'.fake()->uuid().'.jpg',
            'original_name' => fake()->word().'.jpg',
            'mime_type' => 'image/jpeg',
            'size_bytes' => fake()->numberBetween(10_000, 500_000),
            'sort_order' => 0,
        ];
    }
}
