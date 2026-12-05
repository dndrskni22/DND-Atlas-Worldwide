<?php

use App\Http\Middleware\Authenticate;
use App\Http\Middleware\EnsureRolePermission;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // No statefulApi(): this API authenticates with Sanctum Bearer tokens
        // (see src/services/apiClient.ts), not session cookies. statefulApi()
        // made same-origin browser requests CSRF-checked, so POST /api/login
        // from the SPA returned 419 while curl (no session cookie) got 200.
        $middleware->alias([
            'auth' => Authenticate::class,
            'role' => EnsureRolePermission::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Ensure /api/* always returns clean JSON without leaking stack traces (Brief Slide 13)
        $exceptions->shouldRenderJsonWhen(function ($request, Throwable $e) {
            return $request->is('api/*') || $request->expectsJson();
        });
    })->create();
