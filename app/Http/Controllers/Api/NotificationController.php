<?php

namespace App\Http\Controllers\Api;

use App\Models\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController
{
    /**
     * GET /api/notifications — customers see only their own; admin/operators see all.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Notification::orderBy('created_at', 'desc');
        if ($user->isCustomer()) {
            $query->where('user_id', $user->id);
        }
        $paginator = $query->paginate(50);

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

    /**
     * PATCH /api/notifications/{id} — mark one notification read.
     */
    public function markRead(Request $request, int $id): JsonResponse
    {
        $notification = Notification::find($id);
        if (!$notification) {
            return response()->json(['error' => 'NOT_FOUND', 'message' => 'Notification not found.'], 404);
        }
        if ($request->user()->isCustomer() && $notification->user_id !== $request->user()->id) {
            return response()->json(['error' => 'FORBIDDEN', 'message' => 'Forbidden.'], 403);
        }
        $notification->update(['is_read' => true]);

        return response()->json([
            'message' => 'Notification marked as read.',
            'data' => $notification->fresh(),
        ], 200);
    }

    /**
     * POST /api/notifications/mark-all-read — mark all visible notifications read.
     */
    public function markAllRead(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Notification::where('is_read', false);
        if ($user->isCustomer()) {
            $query->where('user_id', $user->id);
        }
        $count = $query->update(['is_read' => true]);

        return response()->json([
            'message' => 'All notifications marked as read.',
            'updated' => $count,
        ], 200);
    }
}
