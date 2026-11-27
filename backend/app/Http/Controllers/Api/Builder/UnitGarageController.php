<?php

namespace App\Http\Controllers\Api\Builder;

use App\Http\Controllers\Controller;
use App\Models\Unit;
use App\Services\UnitGarageAssignmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * @see REQ-PAV-008
 * @see REQ-PAV-012
 */
class UnitGarageController extends Controller
{
    public function update(Request $request, Unit $unit, UnitGarageAssignmentService $assignments): JsonResponse
    {
        $this->authorize('update', $unit);

        $data = $request->validate([
            'no_garage' => ['required', 'boolean'],
            'garage_floor_id' => ['nullable', 'uuid'],
            'garage_unit_ids' => ['present', 'array'],
            'garage_unit_ids.*' => ['uuid', 'distinct'],
        ]);

        $assignments->sync(
            $unit,
            (bool) $data['no_garage'],
            $data['garage_floor_id'] ?? null,
            $data['garage_unit_ids'],
        );

        return response()->json($unit->fresh());
    }
}
