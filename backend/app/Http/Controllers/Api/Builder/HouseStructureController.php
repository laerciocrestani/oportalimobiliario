<?php

namespace App\Http\Controllers\Api\Builder;

use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\OpeningType;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Enums\UnitStatus;
use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Services\HouseStructureService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * @see REQ-TIPO-003
 * @see REQ-TIPO-004
 */
class HouseStructureController extends Controller
{
    public function show(Building $building, HouseStructureService $structure): JsonResponse
    {
        $this->authorize('view', $building);

        return response()->json($structure->present($building));
    }

    public function update(Request $request, Building $building, HouseStructureService $structure): JsonResponse
    {
        $this->authorize('update', $building);

        $data = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'area_m2' => ['nullable', 'numeric', 'min:0'],
            'frontage_m' => ['nullable', 'numeric', 'min:0'],
            'rear_m' => ['nullable', 'numeric', 'min:0'],
            'left_side_m' => ['nullable', 'numeric', 'min:0'],
            'right_side_m' => ['nullable', 'numeric', 'min:0'],
            'corner' => ['sometimes', 'boolean'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'status' => ['sometimes', Rule::enum(UnitStatus::class)],
            'house' => ['required', 'array'],
            'house.built_area_m2' => ['nullable', 'numeric', 'min:0'],
            'house.bedrooms' => ['nullable', 'integer', 'min:0'],
            'house.suites' => ['nullable', 'integer', 'min:0'],
            'house.bathrooms' => ['nullable', 'integer', 'min:0'],
            'house.powder_rooms' => ['nullable', 'integer', 'min:0'],
            'house.balconies' => ['nullable', 'integer', 'min:0'],
            'house.parking_spaces' => ['required', 'integer', 'between:1,2'],
            'house.solar_position' => ['nullable', Rule::enum(SolarPosition::class)],
            'house.sun_period' => ['nullable', Rule::enum(SunPeriod::class)],
            'house.ceiling_type' => ['nullable', Rule::enum(CeilingType::class)],
            'house.opening_type' => ['nullable', Rule::enum(OpeningType::class)],
            'house.flooring_type' => ['nullable', Rule::enum(FlooringType::class)],
        ]);

        return response()->json($structure->save($building, $data));
    }
}
