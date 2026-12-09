<?php

namespace App\Services;

use App\Enums\DationEncumbrance;
use App\Enums\DationKind;
use App\Enums\DationOccupancy;
use App\Enums\DationTopography;
use App\Models\Dation;
use App\Models\User;
use App\Support\Cpf;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * @see REQ-DAC-011
 * @see REQ-DAC-012
 * @see REQ-DAC-013
 * @see REQ-DAC-014
 * @see REQ-DAC-016
 * @see REQ-DAC-019
 * @see REQ-DAC-021
 * @see REQ-DAC-022
 * @see REQ-DAC-023
 */
class DationService
{
    /**
     * Números e campos de característica. O endereço, o patrimônio, a descrição,
     * o valor e os adicionais ficam de fora de propósito.
     *
     * @var list<string>
     */
    private const CHARACTERISTIC_FIELDS = [
        'land_area_m2',
        'built_area_m2',
        'private_area_m2',
        'topography',
        'walled',
        'bedrooms',
        'suites',
        'bathrooms',
        'parking_spaces',
        'floor_number',
        'condominium_name',
    ];

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(User $user, array $attributes): Dation
    {
        if ($user->tenant_id === null) {
            throw ValidationException::withMessages([
                'tenant_id' => 'A dação pertence a uma construtora.',
            ]);
        }

        return DB::transaction(function () use ($user, $attributes): Dation {
            $dation = new Dation([
                'tenant_id' => $user->tenant_id,
                'published' => false,
            ]);

            $dation->fill($this->attributes($attributes, $dation));
            $this->clearDisallowedCharacteristics($dation);
            $dation->published = false;
            $dation->published_at = null;
            $dation->save();

            $this->syncAmenities($dation, $attributes);

            return $dation->refresh();
        });
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(Dation $dation, array $attributes): Dation
    {
        return DB::transaction(function () use ($dation, $attributes): Dation {
            $wasPublished = $dation->published;

            $dation->fill($this->attributes($attributes, $dation));

            if (array_key_exists('kind', $attributes)) {
                $this->clearDisallowedCharacteristics($dation);
            }

            if ($wasPublished && ! $this->canBePublished($dation)) {
                $dation->published = false;
                $dation->published_at = null;
            }

            $dation->save();

            $this->syncAmenities($dation, $attributes);

            return $dation->refresh();
        });
    }

    public function publish(Dation $dation): Dation
    {
        $dation->refresh();

        $errors = [];

        if (! $dation->addressIsComplete()) {
            $errors['address'] = 'Informe o endereço completo para publicar.';
        }

        if (! $dation->media()->exists()) {
            $errors['media'] = 'Inclua ao menos uma foto para publicar.';
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $dation->forceFill([
            'published' => true,
            'published_at' => now(),
        ])->save();

        return $dation->refresh();
    }

    public function unpublish(Dation $dation): Dation
    {
        $dation->forceFill([
            'published' => false,
            'published_at' => null,
        ])->save();

        return $dation->refresh();
    }

    public function delete(Dation $dation): void
    {
        $paths = $dation->media()->pluck('path')->all();

        DB::transaction(function () use ($dation): void {
            $dation->delete();
        });

        $disk = Storage::disk('local');

        if ($paths !== []) {
            $disk->delete($paths);
        }

        $this->removeEmptyDirectory((string) $dation->id);
    }

    public function removeEmptyDirectory(string $dationId): void
    {
        $directory = 'dations/'.$dationId;
        $disk = Storage::disk('local');

        if ($disk->allFiles($directory) !== []) {
            return;
        }

        $disk->deleteDirectory($directory);
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function attributes(array $input, Dation $dation): array
    {
        $data = $this->normalize($input);

        Validator::make($data, $this->rules())->validate();

        if (array_key_exists('previous_owner_cpf', $data) && $data['previous_owner_cpf'] !== null) {
            $data['previous_owner_cpf'] = preg_replace('/\D+/', '', (string) $data['previous_owner_cpf']);
        }

        $data = $this->applyEncumbranceNotes($data, $dation);

        return $this->restrictCharacteristics($data, $this->resultingKind($data, $dation));
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function normalize(array $input): array
    {
        $data = Arr::only($input, [
            'kind',
            'price_brl',
            'zip',
            'street',
            'number',
            'complement',
            'neighborhood',
            'city',
            'state',
            'occupancy',
            'encumbrance',
            'encumbrance_notes',
            'registry_number',
            'previous_owner_name',
            'previous_owner_cpf',
            'land_area_m2',
            'built_area_m2',
            'private_area_m2',
            'topography',
            'walled',
            'bedrooms',
            'suites',
            'bathrooms',
            'parking_spaces',
            'floor_number',
            'condominium_name',
            'description',
        ]);

        if (array_key_exists('previous_owner_cpf', $data)) {
            $raw = $data['previous_owner_cpf'];
            $data['previous_owner_cpf'] = $raw === null || trim((string) $raw) === ''
                ? null
                : (string) $raw;
        }

        if (array_key_exists('zip', $data)) {
            $digits = preg_replace('/\D+/', '', (string) ($data['zip'] ?? '')) ?? '';
            $data['zip'] = $digits === '' ? null : $digits;
        }

        if (array_key_exists('state', $data) && is_string($data['state'])) {
            $state = strtoupper(trim($data['state']));
            $data['state'] = $state === '' ? null : $state;
        }

        return $data;
    }

    /**
     * @return array<string, list<mixed>>
     */
    private function rules(): array
    {
        return [
            'kind' => ['nullable', Rule::enum(DationKind::class)],
            'price_brl' => ['nullable', 'numeric', 'min:0'],
            'zip' => ['nullable', 'string', 'max:8'],
            'street' => ['nullable', 'string', 'max:255'],
            'number' => ['nullable', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:255'],
            'neighborhood' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:255'],
            'state' => ['nullable', 'string', 'size:2'],
            'occupancy' => ['nullable', Rule::enum(DationOccupancy::class)],
            'encumbrance' => ['nullable', Rule::enum(DationEncumbrance::class)],
            'encumbrance_notes' => ['nullable', 'string'],
            'registry_number' => ['nullable', 'string', 'max:255'],
            'previous_owner_name' => ['nullable', 'string', 'max:255'],
            'previous_owner_cpf' => ['nullable', 'string', Cpf::rule()],
            'land_area_m2' => ['nullable', 'numeric', 'min:0'],
            'built_area_m2' => ['nullable', 'numeric', 'min:0'],
            'private_area_m2' => ['nullable', 'numeric', 'min:0'],
            'topography' => ['nullable', Rule::enum(DationTopography::class)],
            'walled' => ['nullable', 'boolean'],
            'bedrooms' => ['nullable', 'integer', 'min:0'],
            'suites' => ['nullable', 'integer', 'min:0'],
            'bathrooms' => ['nullable', 'integer', 'min:0'],
            'parking_spaces' => ['nullable', 'integer', 'min:0'],
            'floor_number' => ['nullable', 'integer', 'min:0'],
            'condominium_name' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function applyEncumbranceNotes(array $data, Dation $dation): array
    {
        $touchesNotes = array_key_exists('encumbrance', $data)
            || array_key_exists('encumbrance_notes', $data);

        if (! $touchesNotes) {
            return $data;
        }

        $encumbrance = array_key_exists('encumbrance', $data)
            ? $data['encumbrance']
            : $dation->encumbrance?->value;

        if ($encumbrance !== DationEncumbrance::Encumbered->value) {
            $data['encumbrance_notes'] = null;
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function resultingKind(array $data, Dation $dation): ?string
    {
        if (array_key_exists('kind', $data)) {
            return $data['kind'] === null ? null : (string) $data['kind'];
        }

        return $dation->kind?->value;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function restrictCharacteristics(array $data, ?string $kind): array
    {
        $allowed = array_flip($this->fieldsForKind($kind));

        foreach (self::CHARACTERISTIC_FIELDS as $field) {
            if (array_key_exists($field, $data) && ! isset($allowed[$field])) {
                $data[$field] = null;
            }
        }

        return $data;
    }

    private function clearDisallowedCharacteristics(Dation $dation): void
    {
        $allowed = array_flip($this->fieldsForKind($dation->kind?->value));

        foreach (self::CHARACTERISTIC_FIELDS as $field) {
            if (! isset($allowed[$field])) {
                $dation->setAttribute($field, null);
            }
        }
    }

    /**
     * @return list<string>
     */
    private function fieldsForKind(?string $kind): array
    {
        return match ($kind) {
            DationKind::Land->value => ['land_area_m2', 'topography', 'walled'],
            DationKind::House->value => [
                'land_area_m2',
                'built_area_m2',
                'bedrooms',
                'suites',
                'bathrooms',
                'parking_spaces',
            ],
            DationKind::Apartment->value => [
                'private_area_m2',
                'bedrooms',
                'suites',
                'bathrooms',
                'parking_spaces',
                'floor_number',
                'condominium_name',
            ],
            default => [],
        };
    }

    private function canBePublished(Dation $dation): bool
    {
        return $dation->addressIsComplete() && $dation->media()->exists();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function syncAmenities(Dation $dation, array $attributes): void
    {
        if (! array_key_exists('amenity_ids', $attributes)) {
            return;
        }

        $ids = collect($attributes['amenity_ids'])
            ->map(fn (mixed $id): int => (int) $id)
            ->unique()
            ->values()
            ->all();

        $dation->amenities()->sync($ids);
    }
}
