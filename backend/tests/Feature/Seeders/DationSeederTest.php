<?php

/**
 * @see REQ-DAC-007
 */
use App\Enums\DationKind;
use App\Models\Dation;
use App\Models\Tenant;
use Database\Seeders\DationSeeder;
use Illuminate\Support\Facades\Schema;

it('creates one draft dation for alpha without a unit', function () {
    Tenant::factory()->create(['slug' => DationSeeder::TENANT_SLUG]);

    (new DationSeeder)->run();

    $dation = Dation::query()->first();

    expect(Dation::query()->count())->toBe(1)
        ->and($dation)->not->toBeNull()
        ->and($dation->tenant->slug)->toBe(DationSeeder::TENANT_SLUG)
        ->and($dation->published)->toBeFalse()
        ->and($dation->published_at)->toBeNull()
        ->and($dation->kind)->toBe(DationKind::House)
        ->and($dation->neighborhood)->toBe(DationSeeder::NEIGHBORHOOD)
        ->and($dation->city)->toBe(DationSeeder::CITY)
        ->and($dation->state)->toBe('RS')
        ->and($dation->listLabel())->toBe('Casa no bairro Santo Antão em Bento Gonçalves')
        ->and(Schema::hasColumn('dations', 'unit_id'))->toBeFalse()
        ->and(array_key_exists('unit_id', $dation->getAttributes()))->toBeFalse();
});

it('does not duplicate the example dation when the seeder runs twice', function () {
    Tenant::factory()->create(['slug' => DationSeeder::TENANT_SLUG]);

    (new DationSeeder)->run();

    $id = Dation::query()->value('id');

    (new DationSeeder)->run();

    expect(Dation::query()->count())->toBe(1)
        ->and(Dation::query()->value('id'))->toBe($id);
});
