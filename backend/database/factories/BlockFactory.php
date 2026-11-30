<?php

namespace Database\Factories;

use App\Enums\BlockLayout;
use App\Enums\BuildingForm;
use App\Models\Block;
use App\Models\Building;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Block>
 */
class BlockFactory extends Factory
{
    protected $model = Block::class;

    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'building_id' => Building::factory()->state(['form' => BuildingForm::Subdivision]),
            'name' => 'Quadra A',
            'layout' => BlockLayout::Single,
            'sort_order' => 0,
        ];
    }

    public function double(): static
    {
        return $this->state(fn () => ['layout' => BlockLayout::Double]);
    }
}
