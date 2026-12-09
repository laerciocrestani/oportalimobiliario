<?php

use App\Tenancy\Middleware\EnsureAdmin;
use App\Tenancy\Middleware\EnsureBroker;
use App\Tenancy\Middleware\EnsureBrokerHasActiveAccess;
use App\Tenancy\Middleware\EnsureBuilder;
use App\Tenancy\Middleware\EnsureNoTenantContext;
use App\Tenancy\Middleware\EnsureTenantContext;
use App\Tenancy\Middleware\ForgetTenantContext;
use App\Tenancy\Middleware\SetPermissionsTeamId;
use App\Tenancy\Middleware\SetTenantFromUser;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');

        $middleware->priority([
            Authenticate::class,
            SetTenantFromUser::class,
            SetPermissionsTeamId::class,
            SubstituteBindings::class,
        ]);

        $middleware->alias([
            'tenant.from.user' => SetTenantFromUser::class,
            'permissions.team' => SetPermissionsTeamId::class,
            'tenant.ensure' => EnsureTenantContext::class,
            'tenant.ensure.none' => EnsureNoTenantContext::class,
            'broker' => EnsureBroker::class,
            'broker.active' => EnsureBrokerHasActiveAccess::class,
            'builder' => EnsureBuilder::class,
            'admin' => EnsureAdmin::class,
        ]);

        $middleware->append(ForgetTenantContext::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*'),
        );
    })->create();
