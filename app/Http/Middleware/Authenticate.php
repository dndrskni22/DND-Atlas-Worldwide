<?php

namespace App\Http\Middleware;

use Illuminate\Auth\Middleware\Authenticate as BaseAuthenticate;
use Illuminate\Http\Request;

class Authenticate extends BaseAuthenticate
{
    /**
     * API-first: never redirect guests to a login route (there is no
     * server-rendered login page; the React SPA handles login). Returning
     * null makes the framework throw AuthenticationException, which the
     * API exception handler renders as 401 JSON.
     */
    protected function redirectTo(Request $request): ?string
    {
        return null;
    }
}
