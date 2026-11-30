<?php

namespace App\Support;

use App\Enums\BuildingCategory;
use App\Enums\FloorKind;
use App\Enums\UnitRole;
use InvalidArgumentException;

final class FloorStructureRules
{
    public static function assertFloorNumber(int $number): void
    {
        if ($number === 1) {
            throw new InvalidArgumentException('Floor number 1 is not allowed.');
        }
    }

    public static function ordinal(int $number): int
    {
        self::assertFloorNumber($number);

        if ($number === 0) {
            return 1;
        }

        return $number;
    }

    public static function unitCode(int $number, UnitRole $role, int $position): string
    {
        self::assertFloorNumber($number);

        if ($number < 0) {
            return sprintf('S%d-%02d', abs($number), $position);
        }

        if ($number === 0 && $role === UnitRole::Garage) {
            return sprintf('V%02d', $position);
        }

        return sprintf('%d%02d', self::ordinal($number), $position);
    }

    /**
     * @return list<FloorKind>
     */
    public static function allowedKinds(BuildingCategory $category, int $number): array
    {
        if ($number < 0) {
            return [FloorKind::Garage];
        }

        if ($number === 0) {
            return [FloorKind::Hall];
        }

        if ($number === 1) {
            return [];
        }

        $kinds = match ($category) {
            BuildingCategory::Residential => [FloorKind::Residential],
            BuildingCategory::Commercial => [FloorKind::Commercial],
            BuildingCategory::Mixed => [FloorKind::Residential, FloorKind::Commercial],
        };

        $kinds[] = FloorKind::Garage;

        return $kinds;
    }
}
