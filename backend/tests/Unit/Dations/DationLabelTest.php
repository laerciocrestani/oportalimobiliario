<?php

/**
 * @see REQ-DAC-004
 * @see REQ-DAC-005
 * @see REQ-DAC-008
 * @see REQ-DAC-010
 */

use App\Models\Dation;
use Illuminate\Support\Facades\Schema;

it('does not link a dation to a unit, reservation or sale', function () {
    $columns = Schema::getColumnListing('dations');

    expect($columns)->not->toContain('unit_id', 'reservation_id', 'sale_id', 'origin', 'building_id');

    $tables = collect(Schema::getForeignKeys('dations'))
        ->pluck('foreign_table')
        ->all();

    expect($tables)->toEqualCanonicalizing(['tenants']);
});

it('labels a dation with neighborhood and city', function () {
    $dation = Dation::factory()->make([
        'kind' => 'house',
        'neighborhood' => 'Santo Antão',
        'city' => 'Bento Gonçalves',
    ]);

    expect($dation->listLabel())->toBe('Casa no bairro Santo Antão em Bento Gonçalves');
});

it('labels a dation with city when the neighborhood is missing', function () {
    $dation = Dation::factory()->make([
        'kind' => 'apartment',
        'neighborhood' => null,
        'city' => 'Bento Gonçalves',
    ]);

    expect($dation->listLabel())->toBe('Apartamento em Bento Gonçalves');
});

it('uses Imóvel when the dation has no kind', function () {
    $dation = Dation::factory()->make([
        'kind' => null,
        'neighborhood' => 'Santo Antão',
        'city' => 'Bento Gonçalves',
    ]);

    expect($dation->listLabel())->toBe('Imóvel no bairro Santo Antão em Bento Gonçalves');
});

it('requires zip, street, number, neighborhood, city and state, ignoring the complement', function () {
    $dation = Dation::factory()->make([
        'zip' => '95700-000',
        'street' => 'Rua Marechal Floriano',
        'number' => 's/n',
        'complement' => null,
        'neighborhood' => 'Santo Antão',
        'city' => 'Bento Gonçalves',
        'state' => 'RS',
    ]);

    expect($dation->addressIsComplete())->toBeTrue();

    $dation->complement = 'sala 2';

    expect($dation->addressIsComplete())->toBeTrue();

    $dation->zip = '9570000';

    expect($dation->addressIsComplete())->toBeFalse();

    $dation->zip = '95700000';
    $dation->street = '  ';

    expect($dation->addressIsComplete())->toBeFalse();

    $dation->street = 'Rua Marechal Floriano';
    $dation->number = null;

    expect($dation->addressIsComplete())->toBeFalse();

    $dation->number = 's/n';
    $dation->neighborhood = '';

    expect($dation->addressIsComplete())->toBeFalse();

    $dation->neighborhood = 'Santo Antão';
    $dation->city = null;

    expect($dation->addressIsComplete())->toBeFalse();

    $dation->city = 'Bento Gonçalves';
    $dation->state = 'R';

    expect($dation->addressIsComplete())->toBeFalse();

    $dation->state = 'RS';

    expect($dation->addressIsComplete())->toBeTrue();
});
