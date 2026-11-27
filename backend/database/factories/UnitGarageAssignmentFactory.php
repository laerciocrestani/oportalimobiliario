<?php

namespace Database\Factories;

use App\Enums\UnitRole;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<UnitGarageAssignment>
 */
class UnitGarageAssignmentFactory extends Factory
{
    protected $model = UnitGarageAssignment::class;

    public function definition(): array
    {
        return [
            'unit_id' => Unit::factory(),
            'garage_unit_id' => Unit::factory()->state(fn () => [
                'role' => UnitRole::Garage,
            ]),
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (UnitGarageAssignment $assignment): void {
            if ($assignment->unit_id === null) {
                return;
            }

            $unit = Unit::query()->find($assignment->unit_id);

            if ($unit !== null) {
                $assignment->tenant_id = $unit->tenant_id;
            }
        });
    }
}
