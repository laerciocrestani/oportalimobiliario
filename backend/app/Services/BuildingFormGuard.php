<?php

namespace App\Services;

use App\Enums\BuildingForm;
use App\Models\Building;
use Illuminate\Validation\ValidationException;

/**
 * @see REQ-FORMA-003
 * @see REQ-FORMA-004
 * @see REQ-FORMA-005
 * @see REQ-TIPO-007
 */
class BuildingFormGuard
{
    public function assertCanChange(Building $building): void
    {
        if (! $building->towers()->exists() && ! $building->blocks()->exists() && ! $building->units()->exists()) {
            return;
        }

        throw ValidationException::withMessages([
            'form' => 'A forma não pode mudar depois que o empreendimento tem torre, quadra ou unidade.',
        ]);
    }

    public function assertVerticalStructure(Building $building): void
    {
        if ($building->form === BuildingForm::Vertical) {
            return;
        }

        throw ValidationException::withMessages([
            'form' => 'Torres e pavimentos só existem no edifício.',
        ]);
    }
}
