<?php

namespace App\Enums;

enum DationOccupancy: string
{
    case Vacant = 'vacant';
    case Occupied = 'occupied';
    case Rented = 'rented';
}
