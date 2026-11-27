<?php

use App\Enums\BuildingCategory;
use App\Enums\FloorKind;
use App\Enums\UnitRole;
use App\Support\FloorStructureRules;

it('backs unit roles with stable strings', function () {
    expect(UnitRole::Habitable->value)->toBe('habitable')
        ->and(UnitRole::Garage->value)->toBe('garage');
});

it('rejects floor number 1', function () {
    expect(fn () => FloorStructureRules::assertFloorNumber(1))
        ->toThrow(InvalidArgumentException::class);
});

it('accepts floor numbers other than 1', function (int $number) {
    expect(fn () => FloorStructureRules::assertFloorNumber($number))
        ->not->toThrow(InvalidArgumentException::class);
})->with([
    'basement' => -1,
    'hall' => 0,
    'second floor' => 2,
    'third floor' => 3,
]);

it('maps stored floor numbers to ordinals', function (int $number, int $ordinal) {
    expect(FloorStructureRules::ordinal($number))->toBe($ordinal);
})->with([
    'hall is the first floor' => [0, 1],
    'second floor stays 2' => [2, 2],
    'third floor stays 3' => [3, 3],
]);

it('formats unit codes by floor and role', function (int $number, UnitRole $role, int $position, string $expected) {
    expect(FloorStructureRules::unitCode($number, $role, $position))->toBe($expected);
})->with([
    'hall habitable' => [0, UnitRole::Habitable, 1, '101'],
    'second hall unit' => [0, UnitRole::Habitable, 2, '102'],
    'hall garage' => [0, UnitRole::Garage, 1, 'V01'],
    'second hall garage' => [0, UnitRole::Garage, 2, 'V02'],
    'first basement garage' => [-1, UnitRole::Garage, 1, 'S1-01'],
    'second basement stall' => [-2, UnitRole::Garage, 3, 'S2-03'],
    'second floor habitable' => [2, UnitRole::Habitable, 1, '201'],
    'second floor garage' => [2, UnitRole::Garage, 1, '201'],
    'third floor second unit' => [3, UnitRole::Habitable, 2, '302'],
    'tenth floor' => [10, UnitRole::Habitable, 1, '1001'],
]);

/**
 * @param  list<FloorKind>  $expected
 */
it('allows floor kinds by category and number', function (BuildingCategory $category, int $number, array $expected) {
    expect(FloorStructureRules::allowedKinds($category, $number))->toBe($expected);
})->with([
    'basement residential' => [BuildingCategory::Residential, -1, [FloorKind::Garage]],
    'basement commercial' => [BuildingCategory::Commercial, -2, [FloorKind::Garage]],
    'basement mixed' => [BuildingCategory::Mixed, -1, [FloorKind::Garage]],
    'hall residential' => [BuildingCategory::Residential, 0, [FloorKind::Hall]],
    'hall commercial' => [BuildingCategory::Commercial, 0, [FloorKind::Hall]],
    'hall mixed' => [BuildingCategory::Mixed, 0, [FloorKind::Hall]],
    'missing floor residential' => [BuildingCategory::Residential, 1, []],
    'missing floor commercial' => [BuildingCategory::Commercial, 1, []],
    'missing floor mixed' => [BuildingCategory::Mixed, 1, []],
    'upper residential' => [BuildingCategory::Residential, 2, [FloorKind::Residential, FloorKind::Garage]],
    'upper residential higher' => [BuildingCategory::Residential, 10, [FloorKind::Residential, FloorKind::Garage]],
    'upper commercial' => [BuildingCategory::Commercial, 3, [FloorKind::Commercial, FloorKind::Garage]],
    'upper mixed' => [BuildingCategory::Mixed, 4, [FloorKind::Residential, FloorKind::Commercial, FloorKind::Garage]],
]);
