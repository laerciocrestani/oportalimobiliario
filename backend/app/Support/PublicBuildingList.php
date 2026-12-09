<?php

namespace App\Support;

use App\Models\Building;
use App\Services\UnitPriceCalculator;

class PublicBuildingList
{
    public function __construct(
        private UnitPriceCalculator $prices,
        private BuildingDelivery $delivery,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function published(?int $tenantId = null): array
    {
        $buildings = Building::query()
            ->where('published', true)
            ->when($tenantId !== null, fn ($query) => $query->where('tenant_id', $tenantId))
            ->withCount('units')
            ->with([
                'cheapestAvailableUnit',
                'publicCoverMedia',
                'tenant.builderUsers',
            ])
            ->orderBy('name')
            ->get(['id', 'tenant_id', 'form', 'slug', 'name', 'description', 'city', 'state', 'seo_title', 'seo_description', 'delivery_month', 'ready_to_move']);

        $labels = $this->delivery->labelsFor($buildings);

        return $buildings
            ->map(fn (Building $building) => $this->toListArray($building, $labels->get($building->id)))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function toListArray(Building $building, ?string $deliveryLabel): array
    {
        $cheapest = $building->cheapestAvailableUnit;
        $cover = $building->publicCoverMedia;
        $mediaPrefix = "/public/buildings/{$building->slug}/media";

        if ($cheapest !== null) {
            $this->prices->decorate($cheapest);
        }

        return [
            'id' => $building->id,
            'slug' => $building->slug,
            'name' => $building->name,
            'description' => $building->description,
            'city' => $building->city,
            'state' => $building->state,
            'seo_title' => $building->seo_title,
            'seo_description' => $building->seo_description,
            'units_count' => $building->units_count,
            'form' => $building->form->value,
            'cheapest_unit' => $cheapest ? [
                'code' => $cheapest->code,
                'price' => $cheapest->price,
                'price_base' => $cheapest->price_base,
                'price_competence' => $cheapest->price_competence?->toDateString(),
                'price_incc_current' => $cheapest->price_incc_current,
                'area_m2' => $cheapest->area_m2,
                'floor' => $cheapest->floor,
            ] : null,
            'cover_image' => BuildingCoverImage::serialize(
                $cover,
                $building->id,
                $mediaPrefix,
            ),
            'builder' => BuilderContact::for($building),
            'delivery_label' => $deliveryLabel,
        ];
    }
}
