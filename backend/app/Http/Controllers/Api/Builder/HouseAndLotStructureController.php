<?php

namespace App\Http\Controllers\Api\Builder;

use App\Enums\BlockLayout;
use App\Enums\BuildingForm;
use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\OpeningType;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Enums\UnitStatus;
use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Services\HouseAndLotStructureService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * @see REQ-FORMA-006
 * @see REQ-FORMA-014
 * @see REQ-FORMA-015
 * @see REQ-FORMA-016
 * @see REQ-TIPO-005
 * @see REQ-TIPO-006
 * @see REQ-TIPO-009
 */
class HouseAndLotStructureController extends Controller
{
    public function show(Building $building, HouseAndLotStructureService $structure): JsonResponse
    {
        return $this->read($building, $structure, BuildingForm::SemiDetached);
    }

    public function showTownhouses(Building $building, HouseAndLotStructureService $structure): JsonResponse
    {
        return $this->read($building, $structure, BuildingForm::Townhouse);
    }

    public function update(Request $request, Building $building, HouseAndLotStructureService $structure): JsonResponse
    {
        return $this->save($request, $building, $structure, BuildingForm::SemiDetached);
    }

    public function updateTownhouses(Request $request, Building $building, HouseAndLotStructureService $structure): JsonResponse
    {
        return $this->save($request, $building, $structure, BuildingForm::Townhouse);
    }

    private function read(Building $building, HouseAndLotStructureService $structure, BuildingForm $form): JsonResponse
    {
        $this->authorize('view', $building);

        return response()->json($structure->present($building, $form));
    }

    private function save(Request $request, Building $building, HouseAndLotStructureService $structure, BuildingForm $form): JsonResponse
    {
        $this->authorize('update', $building);

        $data = $request->validate([
            'blocks' => ['present', 'array'],
            'blocks.*.id' => ['nullable', 'uuid'],
            'blocks.*.name' => ['required', 'string', 'max:255'],
            'blocks.*.layout' => ['required', Rule::enum(BlockLayout::class)],
            'blocks.*.lots' => ['present', 'array'],
            'blocks.*.lots.*.id' => ['nullable', 'uuid'],
            'blocks.*.lots.*.code' => ['required', 'string', 'max:50'],
            'blocks.*.lots.*.area_m2' => ['nullable', 'numeric', 'min:0'],
            'blocks.*.lots.*.frontage_m' => ['nullable', 'numeric', 'min:0'],
            'blocks.*.lots.*.rear_m' => ['nullable', 'numeric', 'min:0'],
            'blocks.*.lots.*.left_side_m' => ['nullable', 'numeric', 'min:0'],
            'blocks.*.lots.*.right_side_m' => ['nullable', 'numeric', 'min:0'],
            'blocks.*.lots.*.corner' => ['sometimes', 'boolean'],
            'blocks.*.lots.*.price' => ['nullable', 'numeric', 'min:0'],
            'blocks.*.lots.*.status' => ['sometimes', Rule::enum(UnitStatus::class)],
            'blocks.*.lots.*.house' => ['required', 'array'],
            'blocks.*.lots.*.house.category' => ['prohibited'],
            'blocks.*.lots.*.house.built_area_m2' => ['nullable', 'numeric', 'min:0'],
            'blocks.*.lots.*.house.bedrooms' => ['nullable', 'integer', 'min:0'],
            'blocks.*.lots.*.house.suites' => ['nullable', 'integer', 'min:0'],
            'blocks.*.lots.*.house.bathrooms' => ['nullable', 'integer', 'min:0'],
            'blocks.*.lots.*.house.powder_rooms' => ['nullable', 'integer', 'min:0'],
            'blocks.*.lots.*.house.balconies' => ['nullable', 'integer', 'min:0'],
            'blocks.*.lots.*.house.parking_spaces' => ['required', 'integer', 'between:1,2'],
            'blocks.*.lots.*.house.solar_position' => ['nullable', Rule::enum(SolarPosition::class)],
            'blocks.*.lots.*.house.sun_period' => ['nullable', Rule::enum(SunPeriod::class)],
            'blocks.*.lots.*.house.ceiling_type' => ['nullable', Rule::enum(CeilingType::class)],
            'blocks.*.lots.*.house.opening_type' => ['nullable', Rule::enum(OpeningType::class)],
            'blocks.*.lots.*.house.flooring_type' => ['nullable', Rule::enum(FlooringType::class)],
        ], [
            'blocks.*.lots.*.house.category.prohibited' => 'A categoria do lote não existe mais.',
        ]);

        return response()->json($structure->replace($building, $data['blocks'], $form));
    }
}
