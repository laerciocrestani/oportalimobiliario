<?php

namespace App\Enums;

enum BuildingForm: string
{
    case Vertical = 'vertical';
    case Subdivision = 'subdivision';
    case House = 'house';
    case Townhouse = 'townhouse';
    case SemiDetached = 'semi_detached';

    /**
     * Public building and broker unit include the house sheet.
     * The builder writes it on /house, /townhouses or /houses, one form each.
     */
    public function includesHouse(): bool
    {
        return match ($this) {
            self::House, self::Townhouse, self::SemiDetached => true,
            self::Vertical, self::Subdivision => false,
        };
    }

    /**
     * Sobrados and Geminados share the row of blocks. Casa does not.
     */
    public function usesHouseRow(): bool
    {
        return match ($this) {
            self::Townhouse, self::SemiDetached => true,
            self::House, self::Vertical, self::Subdivision => false,
        };
    }
}
