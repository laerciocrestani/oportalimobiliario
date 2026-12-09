<?php

/**
 * @see REQ-TIPO-002
 * @see REQ-TIPO-009
 * @see REQ-TIPO-010
 */

use App\Enums\BlockLayout;
use App\Enums\BuildingForm;
use App\Models\Block;
use App\Models\Building;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\UnitHouse;
use App\Support\BuildingCommercialFormMigration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

it('rewrites house and lot into a single row and leaves the subdivision double', function () {
    $tenant = Tenant::factory()->create();
    $geminados = Building::factory()->for($tenant)->create();
    $subdivision = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);

    DB::table('buildings')->where('id', $geminados->id)->update(['form' => 'house_and_lot']);

    $double = Block::factory()->for($tenant)->for($geminados)->double()->create([
        'name' => 'Quadra Dupla',
        'sort_order' => 0,
    ]);
    $single = Block::factory()->for($tenant)->for($geminados)->create([
        'name' => 'Quadra Simples',
        'sort_order' => 1,
    ]);
    $subdivisionDouble = Block::factory()->for($tenant)->for($subdivision)->double()->create();

    $right = Unit::factory()->for($tenant)->for($geminados)->create([
        'tower_id' => null,
        'block_id' => $double->id,
        'code' => '2',
        'floor' => null,
        'grid_column' => 2,
        'sort_order' => 0,
    ]);
    $left = Unit::factory()->for($tenant)->for($geminados)->create([
        'tower_id' => null,
        'block_id' => $double->id,
        'code' => '1',
        'floor' => null,
        'grid_column' => 1,
        'sort_order' => 0,
    ]);
    $next = Unit::factory()->for($tenant)->for($geminados)->create([
        'tower_id' => null,
        'block_id' => $double->id,
        'code' => '3',
        'floor' => null,
        'grid_column' => 1,
        'sort_order' => 1,
    ]);
    $kept = Unit::factory()->for($tenant)->for($geminados)->create([
        'tower_id' => null,
        'block_id' => $single->id,
        'code' => '10',
        'floor' => null,
        'grid_column' => 1,
        'sort_order' => 4,
    ]);
    $lot = Unit::factory()->for($tenant)->for($subdivision)->create([
        'tower_id' => null,
        'block_id' => $subdivisionDouble->id,
        'code' => '7',
        'floor' => null,
        'grid_column' => 2,
        'sort_order' => 0,
    ]);

    BuildingCommercialFormMigration::rewriteStoredForms();

    expect($geminados->refresh()->form)->toBe(BuildingForm::SemiDetached)
        ->and($double->refresh()->layout)->toBe(BlockLayout::Single)
        ->and($left->refresh()->only(['grid_column', 'sort_order']))->toBe(['grid_column' => 1, 'sort_order' => 0])
        ->and($right->refresh()->only(['grid_column', 'sort_order']))->toBe(['grid_column' => 1, 'sort_order' => 1])
        ->and($next->refresh()->only(['grid_column', 'sort_order']))->toBe(['grid_column' => 1, 'sort_order' => 2])
        ->and($single->refresh()->layout)->toBe(BlockLayout::Single)
        ->and($kept->refresh()->sort_order)->toBe(4)
        ->and($subdivision->refresh()->form)->toBe(BuildingForm::Subdivision)
        ->and($subdivisionDouble->refresh()->layout)->toBe(BlockLayout::Double)
        ->and($lot->refresh()->grid_column)->toBe(2)
        ->and(Schema::hasColumn('unit_houses', 'category'))->toBeFalse();
});

function commercialFormsMigration(): object
{
    return require database_path('migrations/2026_12_09_150000_migrate_building_commercial_forms.php');
}

it('rolls geminados back to house and lot and gives the house a category again', function () {
    $tenant = Tenant::factory()->create();
    $geminados = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);
    $subdivision = Building::factory()->for($tenant)->create(['form' => BuildingForm::Subdivision]);
    $block = Block::factory()->for($tenant)->for($geminados)->create();
    $unit = Unit::factory()->for($tenant)->for($geminados)->create([
        'tower_id' => null,
        'block_id' => $block->id,
        'floor' => null,
    ]);
    UnitHouse::factory()->for($tenant)->for($unit)->create(['bedrooms' => 3]);

    commercialFormsMigration()->down();

    expect(DB::table('buildings')->where('id', $geminados->id)->value('form'))->toBe('house_and_lot')
        ->and(DB::table('buildings')->where('id', $subdivision->id)->value('form'))->toBe('subdivision')
        ->and(DB::table('unit_houses')->where('unit_id', $unit->id)->value('category'))->toBe('semi_detached')
        ->and((int) DB::table('unit_houses')->where('unit_id', $unit->id)->value('bedrooms'))->toBe(3);
});

it('refuses to roll back while a house or townhouse building exists', function (BuildingForm $form) {
    $tenant = Tenant::factory()->create();
    $geminados = Building::factory()->for($tenant)->create(['form' => BuildingForm::SemiDetached]);
    Building::factory()->for($tenant)->create(['form' => $form]);

    expect(fn () => commercialFormsMigration()->down())->toThrow(RuntimeException::class, 'Reversão recusada');

    expect(DB::table('buildings')->where('id', $geminados->id)->value('form'))->toBe('semi_detached')
        ->and(Schema::hasColumn('unit_houses', 'category'))->toBeFalse();
})->with([
    'casa' => BuildingForm::House,
    'sobrados' => BuildingForm::Townhouse,
]);
