<?php

namespace App\Http\Controllers\Api\Builder;

use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\FloorKind;
use App\Enums\FloorUnitType;
use App\Enums\OpeningType;
use App\Enums\PropertyPosition;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Enums\UnitRole;
use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Services\BuildingUnitGridService;
use App\Services\UserActivityCatalog;
use App\Support\AmenityPresentation;
use App\Support\BuildingDelivery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * @see REQ-WIZ-005
 * @see REQ-WIZ-006
 * @see REQ-WIZ-007
 * @see REQ-WIZ-008
 * @see REQ-WIZ-009
 * @see REQ-WZR-006
 * @see REQ-WZR-007
 * @see REQ-PAV-002
 * @see REQ-PAV-008
 * @see REQ-PAV-009
 */
class BuildingUnitGridController extends Controller
{
    public function __construct(
        private readonly UserActivityCatalog $activityCatalog,
    ) {}

    public function update(Request $request, Building $building, BuildingUnitGridService $grid, BuildingDelivery $delivery): JsonResponse
    {
        $this->authorize('update', $building);

        $data = $request->validate([
            'towers' => ['required', 'array', 'min:1'],
            'towers.*.id' => ['required', 'uuid'],
            'towers.*.floors' => ['required', 'array', 'min:1'],
            'towers.*.floors.*.number' => ['required', 'integer', 'min:-20', 'max:80'],
            'towers.*.floors.*.kind' => ['required', Rule::enum(FloorKind::class)],
            'towers.*.floors.*.unit_type' => ['nullable', Rule::enum(FloorUnitType::class)],
            'towers.*.floors.*.customized' => ['sometimes', 'boolean'],
            'towers.*.floors.*.not_sellable' => ['sometimes', 'boolean'],
            'towers.*.reference_floor' => ['nullable', 'integer', 'min:-20', 'max:80'],
            'towers.*.floors.*.units' => ['present', 'array'],
            'towers.*.floors.*.units.*.code' => ['nullable', 'string', 'max:50'],
            'towers.*.floors.*.units.*.role' => ['sometimes', 'nullable', Rule::enum(UnitRole::class)],
            'towers.*.floors.*.units.*.no_garage' => ['sometimes', 'boolean'],
            'towers.*.floors.*.units.*.not_sellable' => ['sometimes', 'boolean'],
            'towers.*.floors.*.units.*.garage_floor_number' => ['nullable', 'integer'],
            'towers.*.floors.*.units.*.assigned_garage_codes' => ['sometimes', 'array'],
            'towers.*.floors.*.units.*.assigned_garage_codes.*' => ['string', 'max:50'],
            'towers.*.floors.*.units.*.area_m2' => ['nullable', 'numeric', 'min:0'],
            'towers.*.floors.*.units.*.private_area_m2' => ['nullable', 'numeric', 'min:0'],
            'towers.*.floors.*.units.*.total_area_m2' => ['nullable', 'numeric', 'min:0'],
            'towers.*.floors.*.units.*.bedrooms' => ['nullable', 'integer', 'min:0'],
            'towers.*.floors.*.units.*.bathrooms' => ['nullable', 'integer', 'min:0'],
            'towers.*.floors.*.units.*.suites' => ['nullable', 'integer', 'min:0'],
            'towers.*.floors.*.units.*.powder_rooms' => ['nullable', 'integer', 'min:0'],
            'towers.*.floors.*.units.*.balconies' => ['nullable', 'integer', 'min:0'],
            'towers.*.floors.*.units.*.price' => ['nullable', 'numeric', 'min:0'],
            'towers.*.floors.*.units.*.price_base' => ['nullable', 'numeric', 'min:0'],
            'towers.*.floors.*.units.*.price_competence' => ['nullable', 'date'],
            'towers.*.floors.*.units.*.property_position' => ['nullable', Rule::enum(PropertyPosition::class)],
            'towers.*.floors.*.units.*.solar_position' => ['nullable', Rule::enum(SolarPosition::class)],
            'towers.*.floors.*.units.*.sun_period' => ['nullable', Rule::enum(SunPeriod::class)],
            'towers.*.floors.*.units.*.ceiling_type' => ['nullable', Rule::enum(CeilingType::class)],
            'towers.*.floors.*.units.*.opening_type' => ['nullable', Rule::enum(OpeningType::class)],
            'towers.*.floors.*.units.*.flooring_type' => ['nullable', Rule::enum(FlooringType::class)],
            'towers.*.floors.*.units.*.amenity_ids' => ['sometimes', 'array'],
            'towers.*.floors.*.units.*.amenity_ids.*' => ['integer', Rule::exists('amenities', 'id')->where('active', true)],
        ]);

        $building = $grid->replace($building, $data['towers']);
        $this->activityCatalog->recordBuildingUnitGridReplaced(
            $request->user(),
            $building,
            $building->units()->count(),
        );
        $delivery->attachTowers($building->towers);

        return response()->json(AmenityPresentation::decorateBuilding($building));
    }
}
