<?php

namespace App\Enums;

enum DationKind: string
{
    case Land = 'land';
    case House = 'house';
    case Apartment = 'apartment';

    public function label(): string
    {
        return match ($this) {
            self::Land => 'Terreno',
            self::House => 'Casa',
            self::Apartment => 'Apartamento',
        };
    }
}
