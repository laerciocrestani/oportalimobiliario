<?php

namespace App\Providers;

use App\Listeners\AddConfiguredMailCopy;
use App\Models\Dation;
use App\Models\User;
use App\Policies\TeamMemberPolicy;
use App\Services\UnitPriceCalculator;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->scoped(UnitPriceCalculator::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(User::class, TeamMemberPolicy::class);

        Event::listen(MessageSending::class, AddConfiguredMailCopy::class);

        Route::bind('dation', function (string $value) {
            return Dation::query()->withoutGlobalScope('tenant')->whereKey($value)->firstOrFail();
        });
    }
}
