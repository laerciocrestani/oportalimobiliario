<?php

namespace App\Support;

use App\Enums\BuildingForm;
use App\Models\Block;
use App\Models\Building;
use App\Models\Unit;
use App\Models\UnitHouse;
use App\Models\UnitPlot;

/**
 * @see REQ-FORMA-019
 * @see REQ-FORMA-020
 */
final class UnitLotSheet
{
    public static function expose(Unit $unit, ?Building $building = null): void
    {
        $unit->loadMissing(['plot', 'house', 'block', 'building']);
        $plot = $unit->plot;
        $house = $unit->house;
        $block = $unit->block;
        $form = ($building ?? $unit->building)?->form;

        $unit->unsetRelation('plot');
        $unit->unsetRelation('house');
        $unit->unsetRelation('block');

        if ($unit->block_id === null) {
            return;
        }

        $unit->setAttribute('plot', self::plot($plot));
        $unit->setAttribute('block', self::block($block));

        if ($form === BuildingForm::HouseAndLot) {
            $unit->setAttribute('house', self::house($house));
        }
    }

    /**
     * @return array{area_m2: mixed, frontage_m: mixed, rear_m: mixed, left_side_m: mixed, right_side_m: mixed, corner: bool}|null
     */
    private static function plot(?UnitPlot $plot): ?array
    {
        if ($plot === null) {
            return null;
        }

        return [
            'area_m2' => $plot->area_m2,
            'frontage_m' => $plot->frontage_m,
            'rear_m' => $plot->rear_m,
            'left_side_m' => $plot->left_side_m,
            'right_side_m' => $plot->right_side_m,
            'corner' => (bool) $plot->corner,
        ];
    }

    /**
     * @return array{id: string, name: string}|null
     */
    private static function block(?Block $block): ?array
    {
        if ($block === null) {
            return null;
        }

        return [
            'id' => (string) $block->id,
            'name' => $block->name,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function house(?UnitHouse $house): ?array
    {
        if ($house === null) {
            return null;
        }

        return [
            'category' => $house->category->value,
            'built_area_m2' => $house->built_area_m2,
            'bedrooms' => $house->bedrooms,
            'suites' => $house->suites,
            'bathrooms' => $house->bathrooms,
            'powder_rooms' => $house->powder_rooms,
            'balconies' => $house->balconies,
            'parking_spaces' => $house->parking_spaces,
            'solar_position' => $house->solar_position?->value,
            'sun_period' => $house->sun_period?->value,
            'ceiling_type' => $house->ceiling_type?->value,
            'opening_type' => $house->opening_type?->value,
            'flooring_type' => $house->flooring_type?->value,
        ];
    }
}
