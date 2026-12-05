<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController
{
    /**
     * GET /api/audit-logs — admin only, newest first.
     */
    public function index(Request $request): JsonResponse
    {
        if (!$request->user()?->isAdmin()) {
            return response()->json(['error' => 'FORBIDDEN', 'message' => 'Only Admin can view audit logs.'], 403);
        }
        $paginator = AuditLog::with('actor:id,name,role')->orderBy('created_at', 'desc')->paginate(25);

        return response()->json([
            'data' => $paginator->items(),
            'meta' => [
                'page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'total_pages' => $paginator->lastPage(),
            ],
        ], 200);
    }
}
