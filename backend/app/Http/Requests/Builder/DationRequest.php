<?php

namespace App\Http\Requests\Builder;

use App\Enums\DationEncumbrance;
use App\Enums\DationKind;
use App\Enums\DationOccupancy;
use App\Enums\DationTopography;
use App\Support\Cpf;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

abstract class DationRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $merge = [];

        if ($this->exists('zip')) {
            $digits = preg_replace('/\D+/', '', (string) $this->input('zip')) ?? '';
            $merge['zip'] = $digits === '' ? null : $digits;
        }

        if ($this->exists('state') && is_string($this->input('state'))) {
            $state = strtoupper(trim($this->input('state')));
            $merge['state'] = $state === '' ? null : $state;
        }

        if ($merge !== []) {
            $this->merge($merge);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'kind' => ['sometimes', 'nullable', Rule::enum(DationKind::class)],
            'price_brl' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'zip' => ['sometimes', 'nullable', 'string', 'max:8'],
            'street' => ['sometimes', 'nullable', 'string', 'max:255'],
            'number' => ['sometimes', 'nullable', 'string', 'max:30'],
            'complement' => ['sometimes', 'nullable', 'string', 'max:255'],
            'neighborhood' => ['sometimes', 'nullable', 'string', 'max:255'],
            'city' => ['sometimes', 'nullable', 'string', 'max:255'],
            'state' => ['sometimes', 'nullable', 'string', 'size:2'],
            'occupancy' => ['sometimes', 'nullable', Rule::enum(DationOccupancy::class)],
            'encumbrance' => ['sometimes', 'nullable', Rule::enum(DationEncumbrance::class)],
            'encumbrance_notes' => ['sometimes', 'nullable', 'string'],
            'registry_number' => ['sometimes', 'nullable', 'string', 'max:255'],
            'previous_owner_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'previous_owner_cpf' => ['sometimes', 'nullable', 'string', Cpf::rule()],
            'land_area_m2' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'built_area_m2' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'private_area_m2' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'topography' => ['sometimes', 'nullable', Rule::enum(DationTopography::class)],
            'walled' => ['sometimes', 'nullable', 'boolean'],
            'bedrooms' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'suites' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'bathrooms' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'parking_spaces' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'floor_number' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'condominium_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'amenity_ids' => ['sometimes', 'array'],
            'amenity_ids.*' => ['integer', 'distinct', 'exists:amenities,id'],
            'published' => ['prohibited'],
            'published_at' => ['prohibited'],
        ];
    }
}
