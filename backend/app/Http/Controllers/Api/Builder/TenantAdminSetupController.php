<?php

namespace App\Http\Controllers\Api\Builder;

use App\Http\Controllers\Controller;
use App\Services\TenantAdminInviteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * @see REQ-ADM-007
 */
class TenantAdminSetupController extends Controller
{
    public function __construct(private readonly TenantAdminInviteService $invites) {}

    public function preview(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
        ]);

        return response()->json($this->invites->preview($data['token']));
    }

    public function accept(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'name' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        return response()->json($this->invites->accept(
            $data['token'],
            $data['name'],
            $data['password'],
        ));
    }
}
