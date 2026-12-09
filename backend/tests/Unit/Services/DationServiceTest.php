<?php

/**
 * @see REQ-DAC-011
 * @see REQ-DAC-012
 * @see REQ-DAC-013
 * @see REQ-DAC-016
 * @see REQ-DAC-019
 * @see REQ-DAC-021
 * @see REQ-DAC-022
 */

use App\Enums\DationEncumbrance;
use App\Enums\DationKind;
use App\Models\Amenity;
use App\Models\Dation;
use App\Models\DationMedia;
use App\Models\Tenant;
use App\Models\User;
use App\Services\DationService;
use Illuminate\Validation\ValidationException;

it('clears apartment fields when a house becomes land and keeps address price description and amenities', function () {
    $owner = dationOwner();
    $amenity = Amenity::factory()->create();
    $dation = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
        'kind' => 'house',
        'price_brl' => '200000.00',
        'description' => 'Casa usada',
        'land_area_m2' => '360.50',
        'built_area_m2' => '120.00',
        'private_area_m2' => '80.00',
        'bedrooms' => 3,
        'floor_number' => 2,
        'condominium_name' => 'Solar',
        ...dationCompleteAddress(),
    ]);
    $dation->amenities()->attach($amenity->id);

    $updated = app(DationService::class)->update($dation, ['kind' => 'land']);

    expect($updated->kind)->toBe(DationKind::Land)
        ->and($updated->private_area_m2)->toBeNull()
        ->and($updated->floor_number)->toBeNull()
        ->and($updated->condominium_name)->toBeNull()
        ->and($updated->built_area_m2)->toBeNull()
        ->and($updated->bedrooms)->toBeNull()
        ->and($updated->land_area_m2)->toBe('360.50')
        ->and($updated->street)->toBe('Rua Marechal Floriano')
        ->and($updated->description)->toBe('Casa usada')
        ->and($updated->price_brl)->toBe('200000.00')
        ->and($updated->amenities()->pluck('amenities.id')->all())->toBe([$amenity->id]);
});

it('rejects publish without a complete address and without a photo', function () {
    $owner = dationOwner();
    $service = app(DationService::class);

    $withoutPhoto = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
        ...dationCompleteAddress(),
    ]);

    expectDationFailure(fn () => $service->publish($withoutPhoto), ['media']);
    expect($withoutPhoto->refresh()->published)->toBeFalse();

    $withoutAddress = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
        'street' => 'Rua A',
    ]);
    DationMedia::factory()->create(['dation_id' => $withoutAddress->id]);

    expectDationFailure(fn () => $service->publish($withoutAddress), ['address']);
    expect($withoutAddress->refresh()->published)->toBeFalse();

    $incomplete = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
    ]);

    expectDationFailure(fn () => $service->publish($incomplete), ['address', 'media']);
});

it('unpublishes a published dation when an update leaves it without a photo or a complete address', function () {
    $owner = dationOwner();
    $service = app(DationService::class);

    $withoutPhoto = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
        'published' => true,
        'published_at' => now(),
        ...dationCompleteAddress(),
    ]);

    $unpublished = $service->update($withoutPhoto, ['description' => 'Sem foto']);

    expect($unpublished->published)->toBeFalse()
        ->and($unpublished->published_at)->toBeNull()
        ->and($unpublished->description)->toBe('Sem foto');

    $withoutAddress = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
        'published' => true,
        'published_at' => now(),
        ...dationCompleteAddress(),
    ]);
    DationMedia::factory()->create(['dation_id' => $withoutAddress->id]);

    $draft = $service->update($withoutAddress, ['street' => null]);

    expect($draft->published)->toBeFalse()
        ->and($draft->published_at)->toBeNull()
        ->and($draft->media()->exists())->toBeTrue();

    $complete = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
        'published' => true,
        'published_at' => now(),
        ...dationCompleteAddress(),
    ]);
    DationMedia::factory()->create(['dation_id' => $complete->id]);

    $kept = $service->update($complete, ['description' => 'Segue publicada']);

    expect($kept->published)->toBeTrue()
        ->and($kept->published_at)->not->toBeNull()
        ->and($kept->description)->toBe('Segue publicada');
});

it('clears published_at when a complete dation goes back to draft', function () {
    $owner = dationOwner();
    $service = app(DationService::class);
    $dation = Dation::factory()->create([
        'tenant_id' => $owner->tenant_id,
        ...dationCompleteAddress(),
    ]);
    DationMedia::factory()->create(['dation_id' => $dation->id]);

    $published = $service->publish($dation);

    expect($published->published)->toBeTrue()
        ->and($published->published_at)->not->toBeNull();

    $draft = $service->unpublish($published->refresh());

    expect($draft->published)->toBeFalse()
        ->and($draft->published_at)->toBeNull()
        ->and($draft->addressIsComplete())->toBeTrue()
        ->and($draft->media()->exists())->toBeTrue();
});

it('rejects an invalid cpf and a negative price', function () {
    $owner = dationOwner();
    $service = app(DationService::class);

    expectDationFailure(
        fn () => $service->create($owner, ['previous_owner_cpf' => '111.111.111-11']),
        ['previous_owner_cpf'],
    );

    expect(Dation::query()->where('tenant_id', $owner->tenant_id)->count())->toBe(0);

    expectDationFailure(
        fn () => $service->create($owner, ['price_brl' => -10]),
        ['price_brl'],
    );
});

it('stores a masked cpf as digits and encumbrance notes only when there is debt', function () {
    $owner = dationOwner();
    $service = app(DationService::class);

    $dation = $service->create($owner, [
        'previous_owner_cpf' => '529.982.247-25',
        'encumbrance' => 'clear',
        'encumbrance_notes' => 'IPTU em aberto',
    ]);

    expect($dation->previous_owner_cpf)->toBe('52998224725')
        ->and($dation->encumbrance)->toBe(DationEncumbrance::Clear)
        ->and($dation->encumbrance_notes)->toBeNull();

    $withDebt = $service->update($dation, [
        'encumbrance' => 'encumbered',
        'encumbrance_notes' => 'IPTU 2024',
    ]);

    expect($withDebt->encumbrance)->toBe(DationEncumbrance::Encumbered)
        ->and($withDebt->encumbrance_notes)->toBe('IPTU 2024');

    $cleared = $service->update($withDebt, ['encumbrance' => 'clear']);

    expect($cleared->encumbrance_notes)->toBeNull()
        ->and($cleared->previous_owner_cpf)->toBe('52998224725');
});

function dationOwner(): User
{
    $tenant = Tenant::factory()->create();

    return User::factory()->builder()->for($tenant)->create();
}

/**
 * @return array<string, string>
 */
function dationCompleteAddress(): array
{
    return [
        'zip' => '95700000',
        'street' => 'Rua Marechal Floriano',
        'number' => 's/n',
        'neighborhood' => 'Santo Antão',
        'city' => 'Bento Gonçalves',
        'state' => 'RS',
    ];
}

/**
 * @param  list<string>  $keys
 */
function expectDationFailure(callable $callback, array $keys): void
{
    try {
        $callback();
    } catch (ValidationException $exception) {
        expect($exception->status)->toBe(422)
            ->and(array_keys($exception->errors()))->toEqualCanonicalizing($keys);

        return;
    }

    throw new RuntimeException('Era esperado um erro 422.');
}
