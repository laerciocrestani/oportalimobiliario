<?php

namespace App\Support;

use App\Enums\FloorKind;
use App\Enums\UnitRole;
use Illuminate\Support\Facades\DB;

final class FloorRoleBackfill
{
    public static function run(): void
    {
        $garageFloorIds = DB::table('floors')
            ->where('kind', FloorKind::Garage->value)
            ->pluck('id');

        if ($garageFloorIds->isEmpty()) {
            return;
        }

        $unitIds = collect();

        foreach ($garageFloorIds->chunk(500) as $floorIds) {
            $unitIds = $unitIds->merge(
                DB::table('units')
                    ->whereIn('floor_id', $floorIds->all())
                    ->pluck('id'),
            );
        }

        foreach ($unitIds->chunk(500) as $ids) {
            DB::table('units')
                ->whereIn('id', $ids->all())
                ->update(['role' => UnitRole::Garage->value]);
        }
    }
}
