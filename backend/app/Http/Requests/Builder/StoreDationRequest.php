<?php

namespace App\Http\Requests\Builder;

use App\Models\Dation;

class StoreDationRequest extends DationRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Dation::class) ?? false;
    }
}
