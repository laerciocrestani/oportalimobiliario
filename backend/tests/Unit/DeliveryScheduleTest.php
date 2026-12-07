<?php

use App\Support\DeliverySchedule;

it('hides a delivery that has no month', function () {
    expect(DeliverySchedule::label([
        ['month' => null, 'ready' => false],
        ['month' => null, 'ready' => true],
    ]))->toBeNull();
});

it('phrases a forecast and a completed delivery', function () {
    expect(DeliverySchedule::label([
        ['month' => '2027-12', 'ready' => false],
    ]))->toBe('entrega dez/2027')
        ->and(DeliverySchedule::label([
            ['month' => '2027-12', 'ready' => true],
        ]))->toBe('entregue em dez/2027');
});

it('ranges months that share the same situation', function () {
    expect(DeliverySchedule::label([
        ['month' => '2028-12', 'ready' => false],
        ['month' => '2027-06', 'ready' => false],
        ['month' => '2027-06', 'ready' => false],
    ]))->toBe('entrega jun/2027 a dez/2028')
        ->and(DeliverySchedule::label([
            ['month' => '2026-03', 'ready' => true],
            ['month' => '2028-12', 'ready' => true],
        ]))->toBe('entregue em mar/2026 a dez/2028');
});

it('joins different situations in chronological order and skips towers without a month', function () {
    expect(DeliverySchedule::label([
        ['month' => '2028-12', 'ready' => false],
        ['month' => null, 'ready' => false],
        ['month' => '2026-03', 'ready' => true],
    ]))->toBe('entregue em mar/2026 · entrega dez/2028');
});
