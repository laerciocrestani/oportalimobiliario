<?php

namespace App\Http\Controllers\Api\Builder;

use App\Http\Controllers\Controller;
use App\Models\TenantNote;
use Illuminate\Http\JsonResponse;

class TenantNoteController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(
            TenantNote::query()->orderBy('id')->get(),
        );
    }
}
