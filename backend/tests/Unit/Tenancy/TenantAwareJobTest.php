<?php

/**
 * @see REQ-TEN-006
 */
use App\Tenancy\Concerns\TenantAwareJob;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

it('stores tenant id on job payload', function () {
    $job = new class(7) implements ShouldQueue
    {
        use Queueable;
        use TenantAwareJob;
    };

    expect($job->tenantId)->toBe(7);
});
