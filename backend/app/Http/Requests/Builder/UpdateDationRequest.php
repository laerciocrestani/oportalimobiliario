<?php

namespace App\Http\Requests\Builder;

use App\Models\Dation;

class UpdateDationRequest extends DationRequest
{
    public function authorize(): bool
    {
        $dation = $this->route('dation');

        return $dation instanceof Dation
            && ($this->user()?->can('update', $dation) ?? false);
    }
}
