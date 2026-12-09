<?php

namespace App\Enums;

enum BuildingForm: string
{
    case Vertical = 'vertical';
    case Subdivision = 'subdivision';
    case House = 'house';
    case Townhouse = 'townhouse';
    case SemiDetached = 'semi_detached';

    public function includesHouse(): bool
    {
        return match ($this) {
            self::House, self::Townhouse, self::SemiDetached => true,
            self::Vertical, self::Subdivision => false,
        };
    }
}
