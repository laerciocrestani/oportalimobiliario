<?php

namespace App\Http\Controllers\Api\Builder;

use App\Enums\BlockLayout;
use App\Enums\UnitStatus;
use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Services\SubdivisionStructureService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * @see REQ-FORMA-006
 * @see REQ-FORMA-008
 * @see REQ-FORMA-011
 * @see REQ-FORMA-013
 * @see REQ-FORMA-015
 */
class SubdivisionStructureController extends Controller
{
    public function show(Building $building, SubdivisionStructureService $structure): JsonResponse
    {
        $this->authorize('view', $building);

        return response()->json($structure->present($building));
    }

    public function update(Request $request, Building $building, SubdivisionStructureService $structure): JsonResponse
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
            'blocks.*.lots.*.house' => ['prohibited'],
        ]);

        return response()->json($structure->replace($building, $data['blocks']));
    }
}
