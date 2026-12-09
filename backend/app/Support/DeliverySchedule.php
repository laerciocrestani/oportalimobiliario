<?php

namespace App\Support;

use Illuminate\Http\Request;

class DeliverySchedule
{
    /** @var array<int, string> */
    private const MONTHS = [
        1 => 'jan',
        2 => 'fev',
        3 => 'mar',
        4 => 'abr',
        5 => 'mai',
        6 => 'jun',
        7 => 'jul',
        8 => 'ago',
        9 => 'set',
        10 => 'out',
        11 => 'nov',
        12 => 'dez',
    ];

    /**
     * Blank months become null. Ready-to-move stays on only when the month that
     * will be stored is present. $currentMonth is the value already saved when
     * this request does not send a month.
     */
    public static function prepare(Request $request, ?string $currentMonth = null): void
    {
        if ($request->exists('delivery_month') && $request->input('delivery_month') === '') {
            $request->merge(['delivery_month' => null]);
        }

        if (! $request->exists('delivery_month') && ! $request->exists('ready_to_move')) {
            return;
        }

        $month = $request->exists('delivery_month')
            ? $request->input('delivery_month')
            : $currentMonth;

        if ($month === null || $month === '') {
            $request->merge(['ready_to_move' => false]);
        }
    }

    /**
     * @return array<string, list<string>>
     */
    public static function rules(): array
    {
        return [
            'delivery_month' => ['sometimes', 'nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'ready_to_move' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @param  list<array{month: ?string, ready: bool}>  $points
     */
    public static function label(array $points): ?string
    {
        /** @var array<string, array<string, true>> $groups */
        $groups = [];

        foreach ($points as $point) {
            $month = $point['month'] ?? null;

            if (! is_string($month) || preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) !== 1) {
                continue;
            }

            $groups[$point['ready'] ? 'ready' : 'forecast'][$month] = true;
        }

        if ($groups === []) {
            return null;
        }

        $phrases = [];

        foreach ($groups as $kind => $months) {
            $keys = array_keys($months);
            sort($keys);
            $phrases[] = [
                'month' => $keys[0],
                'ready' => $kind === 'ready',
                'text' => self::phrase($kind === 'ready', $keys),
            ];
        }

        usort($phrases, function (array $left, array $right): int {
            $byMonth = $left['month'] <=> $right['month'];

            if ($byMonth !== 0) {
                return $byMonth;
            }

            return $left['ready'] === $right['ready'] ? 0 : ($left['ready'] ? -1 : 1);
        });

        return implode(' · ', array_column($phrases, 'text'));
    }

    /**
     * @param  list<string>  $months
     */
    private static function phrase(bool $ready, array $months): string
    {
        $first = self::format($months[0]);
        $last = self::format($months[array_key_last($months)]);

        if ($first === $last) {
            return $ready ? "entregue em {$first}" : "entrega {$first}";
        }

        return $ready ? "entregue em {$first} a {$last}" : "entrega {$first} a {$last}";
    }

    private static function format(string $month): string
    {
        $number = (int) substr($month, 5, 2);

        return self::MONTHS[$number].'/'.substr($month, 0, 4);
    }
}
