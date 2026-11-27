<?php

namespace Database\Factories;

use App\Models\Floor;
use App\Models\FloorGarageStock;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FloorGarageStock>
 */
class FloorGarageStockFactory extends Factory
{
    protected $model = FloorGarageStock::class;

    public function definition(): array
    {
        return [
            'floor_id' => Floor::factory(),
            'garage_floor_id' => Floor::factory()->garage(),
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (FloorGarageStock $stock): void {
            if ($stock->floor_id === null) {
                return;
            }

            $floor = Floor::query()->find($stock->floor_id);

            if ($floor !== null) {
                $stock->tenant_id = $floor->tenant_id;
            }
        });
    }
}
