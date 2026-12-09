<?php

namespace App\Http\Controllers\Api\Builder;

use App\Enums\BlockNaming;
use App\Enums\BuildingCategory;
use App\Enums\BuildingForm;
use App\Enums\CeilingType;
use App\Enums\FlooringType;
use App\Enums\FloorKind;
use App\Enums\OpeningType;
use App\Enums\PriceMode;
use App\Enums\SolarPosition;
use App\Enums\SunPeriod;
use App\Enums\UnitRole;
use App\Enums\UnitStatus;
use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Models\Floor;
use App\Models\FloorGarageStock;
use App\Models\Tower;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use App\Services\AmenityAssignmentService;
use App\Services\BuildingFormGuard;
use App\Services\UserActivityCatalog;
use App\Support\AmenityPresentation;
use App\Support\BuildingCoverImage;
use App\Support\BuildingDelivery;
use App\Support\BuildingListCard;
use App\Support\BuildingSlug;
use App\Support\DeliverySchedule;
use App\Support\UnitsSummary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * @see REQ-EMP-001
 * @see REQ-EMP-004
 * @see REQ-WIZ-002
 * @see REQ-WIZ-003
 * @see REQ-WIZ-009
 * @see REQ-WIZ-011
 * @see REQ-WIZ-015
 * @see REQ-WZR-010
 * @see REQ-PAV-006
 * @see REQ-FORMA-001
 * @see REQ-FORMA-002
 * @see REQ-FORMA-003
 */
class BuildingController extends Controller
{
    public function __construct(
        private readonly UserActivityCatalog $activityCatalog,
    ) {}

    /**
     * @return array<string, mixed>
     */
    private function buildingRules(?Building $building = null): array
    {
        $slugUnique = Rule::unique('buildings', 'slug');

        if ($building !== null) {
            $slugUnique = $slugUnique->ignore($building->id);
        }

        return [
            'name' => [$building === null ? 'required' : 'sometimes', 'string', 'max:255'],
            'category' => ['sometimes', Rule::enum(BuildingCategory::class)],
            'form' => ['sometimes', Rule::enum(BuildingForm::class)],
            'slug' => ['nullable', 'string', 'max:255', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slugUnique],
            'zip' => ['nullable', 'string', 'regex:/^\d{8}$/'],
            'street' => ['nullable', 'string', 'max:255'],
            'number' => ['nullable', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:255'],
            'neighborhood' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'city' => ['nullable', 'string', 'max:255'],
            'state' => ['nullable', 'string', 'size:2'],
            'ceiling_type' => ['nullable', Rule::enum(CeilingType::class)],
            'opening_type' => ['nullable', Rule::enum(OpeningType::class)],
            'flooring_type' => ['nullable', Rule::enum(FlooringType::class)],
            'solar_position' => ['nullable', Rule::enum(SolarPosition::class)],
            'sun_period' => ['nullable', Rule::enum(SunPeriod::class)],
            'published' => ['sometimes', 'boolean'],
            'deactivated' => ['sometimes', 'boolean'],
            'price_mode' => ['sometimes', Rule::enum(PriceMode::class)],
            'block_naming' => ['sometimes', Rule::enum(BlockNaming::class)],
            'wizard_step' => ['sometimes', 'integer', 'min:1', 'max:4'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
            ...DeliverySchedule::rules(),
        ];
    }

    private function prepareBuildingRequest(Request $request, ?string $currentMonth = null): void
    {
        $merge = [];

        if ($request->exists('zip')) {
            $digits = preg_replace('/\D/', '', (string) $request->input('zip')) ?: null;
            $merge['zip'] = $digits;
        }

        if ($request->exists('state') && is_string($request->input('state'))) {
            $merge['state'] = strtoupper($request->input('state')) ?: null;
        }

        DeliverySchedule::prepare($request, $currentMonth);

        if ($merge !== []) {
            $request->merge($merge);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function applyDeactivated(array $data, ?Building $building = null): array
    {
        $deactivated = null;

        if (array_key_exists('deactivated', $data)) {
            $deactivated = filter_var($data['deactivated'], FILTER_VALIDATE_BOOLEAN);
            unset($data['deactivated']);
        }

        if (array_key_exists('published', $data) && filter_var($data['published'], FILTER_VALIDATE_BOOLEAN)) {
            $data['published'] = true;
            $data['deactivated_at'] = null;
        } elseif ($deactivated === true) {
            $data['published'] = false;
            $data['deactivated_at'] = $building?->deactivated_at ?? now();
        } elseif ($deactivated === false) {
            $data['deactivated_at'] = null;
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function blankAddressToNull(array $data): array
    {
        foreach (['zip', 'street', 'number', 'complement', 'neighborhood', 'city', 'state', 'ceiling_type', 'opening_type', 'flooring_type', 'solar_position', 'sun_period'] as $field) {
            if (array_key_exists($field, $data) && $data[$field] === '') {
                $data[$field] = null;
            }
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return list<int>|null
     */
    private function pullAmenityIds(array &$data): ?array
    {
        if (! array_key_exists('amenity_ids', $data)) {
            return null;
        }

        $ids = collect($data['amenity_ids'])
            ->map(fn (mixed $id): int => (int) $id)
            ->values()
            ->all();
        unset($data['amenity_ids']);

        return $ids;
    }

    public function index(Request $request, BuildingDelivery $delivery, BuildingListCard $listCard): JsonResponse
    {
        $this->authorize('viewAny', Building::class);

        $listingStatus = $request->validate([
            'listing_status' => ['sometimes', 'string', 'in:published,draft,inactive'],
        ])['listing_status'] ?? null;

        $buildings = Building::query()
            ->when($listingStatus === 'published', fn ($query) => $query->where('published', true)->whereNull('deactivated_at'))
            ->when($listingStatus === 'draft', fn ($query) => $query->where('published', false)->whereNull('deactivated_at'))
            ->when($listingStatus === 'inactive', fn ($query) => $query->whereNotNull('deactivated_at'))
            ->with([
                'coverMedia',
                'amenities' => fn ($query) => $query->orderBy('name'),
            ])
            ->withCount(['towers', 'blocks'])
            ->orderBy('name')
            ->get();

        $summaries = $this->summariesForBuildings($buildings->pluck('id'));
        $labels = $delivery->labelsFor($buildings);
        $cards = $listCard->forBuildings($buildings);

        $buildings->each(function (Building $building) use ($summaries, $labels, $cards): void {
            $counts = $summaries->get($building->id, collect());
            $building->setAttribute('units_summary', UnitsSummary::fromCounts($counts));
            $building->setAttribute('delivery_label', $labels->get($building->id));
            $building->setAttribute('list_card', $cards->get($building->id));
            $building->setAttribute(
                'cover_image',
                BuildingCoverImage::serialize(
                    $building->coverMedia,
                    $building->id,
                    "/builder/buildings/{$building->id}/media",
                ),
            );
            AmenityPresentation::decorateBuilding($building);
        });

        return response()->json($buildings);
    }

    public function store(Request $request, AmenityAssignmentService $amenities, BuildingDelivery $delivery): JsonResponse
    {
        $this->authorize('create', Building::class);

        $this->prepareBuildingRequest($request);
        $data = $this->blankAddressToNull($request->validate([
            ...$this->buildingRules(),
            ...$amenities->rules(),
        ]));
        $amenityIds = $this->pullAmenityIds($data);
        $this->guardBuildingDelivery(null, $this->resolvedForm(null, $data), $data);

        $data['slug'] = $data['slug'] ?? BuildingSlug::generateUnique($data['name']);
        $data['published'] = $data['published'] ?? false;
        $data['wizard_step'] = $data['wizard_step'] ?? 1;
        $data = $this->applyDeactivated($data);

        if ($data['published'] === true) {
            $form = $this->resolvedForm(null, $data);
            $this->assertHouseHasUnit(null, $form);
            $this->assertRowHasTwoUnits(null, $form);
        }

        $building = Building::query()->create($data);

        if ($amenityIds !== null) {
            $amenities->syncBuilding($building, $amenityIds);
        }

        $fresh = AmenityPresentation::decorateBuilding($building->fresh(['amenities']) ?? $building);
        $fresh->setAttribute('units_summary', UnitsSummary::empty());
        $delivery->attach($fresh);

        $this->activityCatalog->recordBuildingCreated($request->user(), $fresh);

        return response()->json($fresh, 201);
    }

    public function show(Building $building, BuildingDelivery $delivery): JsonResponse
    {
        $this->authorize('view', $building);

        $building->load([
            'towers' => fn ($query) => $query->orderBy('sort_order')->orderBy('name'),
            'towers.floors' => fn ($query) => $query->orderBy('number'),
            'towers.floors.stockLinks.garageFloor:id,number',
            'towers.units' => fn ($query) => $query->with(['reservation', 'garageAssignments.garageUnit:id,code'])->orderByDesc('floor')->orderBy('code'),
            'units.tower:id,name,building_id',
            'units.block:id,name,sort_order',
            'units' => fn ($query) => $query->with(['reservation', 'garageAssignments.garageUnit:id,code'])->orderByDesc('floor')->orderBy('code'),
            ...AmenityPresentation::buildingEagerLoad(),
        ]);

        $this->exposeGarageEditorFields($building);
        $building->setAttribute('units_summary', $building->computeUnitsSummary());

        $building->towers->each(function (Tower $tower): void {
            $tower->setAttribute('units_summary', $tower->computeUnitsSummary());
        });
        $delivery->attach($building);
        $delivery->attachTowers($building->towers);

        return response()->json(AmenityPresentation::decorateBuilding($building));
    }

    private function exposeGarageEditorFields(Building $building): void
    {
        $building->towers->each(function (Tower $tower): void {
            $tower->floors->each(function (Floor $floor): void {
                $numbers = $floor->stockLinks
                    ->map(fn (FloorGarageStock $link): ?int => $link->garageFloor?->number)
                    ->filter(fn (mixed $number): bool => is_int($number))
                    ->unique()
                    ->sort()
                    ->values()
                    ->all();

                $floor->setAttribute('garage_floor_numbers', $numbers);
                $floor->unsetRelation('stockLinks');
            });

            $tower->units->each(fn (Unit $unit) => $this->exposeAssignedGarages($unit));
        });

        $building->units->each(fn (Unit $unit) => $this->exposeAssignedGarages($unit));
    }

    private function exposeAssignedGarages(Unit $unit): void
    {
        $spots = $unit->garageAssignments
            ->map(fn (UnitGarageAssignment $assignment): array => [
                'id' => (string) $assignment->garage_unit_id,
                'code' => $assignment->garageUnit?->code,
            ])
            ->filter(fn (array $spot): bool => is_string($spot['code']) && $spot['code'] !== '')
            ->sortBy('code')
            ->values()
            ->all();

        $unit->setAttribute('assigned_garage_units', $spots);
        $unit->unsetRelation('garageAssignments');
    }

    public function update(Request $request, Building $building, AmenityAssignmentService $amenities, BuildingDelivery $delivery): JsonResponse
    {
        $this->authorize('update', $building);

        $this->prepareBuildingRequest($request, $building->delivery_month);
        $data = $this->blankAddressToNull($request->validate([
            ...$this->buildingRules($building),
            ...$amenities->rules(),
        ]));
        $amenityIds = $this->pullAmenityIds($data);
        $this->guardBuildingDelivery($building, $this->resolvedForm($building, $data), $data);

        $data = $this->applyDeactivated($data, $building);

        if (array_key_exists('published', $data) && $data['published'] === true) {
            $form = $this->resolvedForm($building, $data);
            $this->assertHouseHasUnit($building, $form);
            $this->assertRowHasTwoUnits($building, $form);
            $data['wizard_completed_at'] = now();
            $data['wizard_step'] = $data['wizard_step'] ?? 4;
        }

        if (array_key_exists('price_mode', $data) && $data['price_mode'] !== $building->price_mode->value) {
            $this->assertPriceModeCanChange($building);
        }

        if (array_key_exists('form', $data)) {
            $target = $data['form'] instanceof BuildingForm
                ? $data['form']
                : BuildingForm::from((string) $data['form']);

            if ($target !== $building->form) {
                app(BuildingFormGuard::class)->assertCanChange($building);
            }
        }

        if (array_key_exists('category', $data)) {
            $target = $data['category'] instanceof BuildingCategory
                ? $data['category']
                : BuildingCategory::from((string) $data['category']);

            if ($target !== $building->category) {
                $this->assertCategoryCanChange($building, $target);
            }
        }

        $wasPublished = (bool) $building->published;
        $oldValues = $building->only(array_keys($data));

        $building->update($data);

        if ($amenityIds !== null) {
            $amenities->syncBuilding($building, $amenityIds);
        }

        $building->refresh();
        $actor = $request->user();

        if (! $wasPublished && $building->published) {
            $this->activityCatalog->recordBuildingPublished($actor, $building);
        }

        $tracked = collect($data)->except(['wizard_step', 'wizard_completed_at', 'published']);

        if ($tracked->isNotEmpty() || ($wasPublished && ! $building->published)) {
            $this->activityCatalog->recordBuildingUpdated($actor, $building, $oldValues, $data);
        }

        $fresh = AmenityPresentation::decorateBuilding(
            $building->fresh(['amenities']) ?? $building,
        );
        $delivery->attach($fresh);

        return response()->json($fresh);
    }

    /**
     * Casa publishes only after the single unit is stored.
     *
     * @see REQ-TIPO-003
     */
    private function assertHouseHasUnit(?Building $building, BuildingForm $form): void
    {
        if ($form !== BuildingForm::House) {
            return;
        }

        if ($building !== null && $building->units()->exists()) {
            return;
        }

        throw ValidationException::withMessages([
            'published' => 'A casa só publica com a unidade gravada.',
        ]);
    }

    /**
     * Sobrados and Geminados publish only with two units already stored.
     *
     * @see REQ-TIPO-006
     */
    private function assertRowHasTwoUnits(?Building $building, BuildingForm $form): void
    {
        if (! $form->usesHouseRow()) {
            return;
        }

        if ($building !== null && $building->units()->count() >= 2) {
            return;
        }

        throw ValidationException::withMessages([
            'published' => 'Sobrados e geminados só publicam com pelo menos duas unidades.',
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function resolvedForm(?Building $building, array $data): BuildingForm
    {
        if (! array_key_exists('form', $data)) {
            return $building?->form ?? BuildingForm::Vertical;
        }

        return $data['form'] instanceof BuildingForm
            ? $data['form']
            : BuildingForm::from((string) $data['form']);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function guardBuildingDelivery(?Building $building, BuildingForm $form, array &$data): void
    {
        if ($form !== BuildingForm::Vertical) {
            return;
        }

        if (array_key_exists('delivery_month', $data) || array_key_exists('ready_to_move', $data)) {
            throw ValidationException::withMessages([
                'delivery_month' => 'No edifício, a data de entrega fica em cada torre.',
            ]);
        }

        if ($building !== null && $building->form !== BuildingForm::Vertical) {
            $data['delivery_month'] = null;
            $data['ready_to_move'] = false;
        }
    }

    private function assertCategoryCanChange(Building $building, BuildingCategory $target): void
    {
        $blocked = match ($target) {
            BuildingCategory::Mixed => false,
            BuildingCategory::Commercial => $this->buildingHasFloorKind($building, FloorKind::Residential),
            BuildingCategory::Residential => $this->buildingHasFloorKind($building, FloorKind::Commercial)
                || $this->buildingHasHallShop($building),
        };

        if (! $blocked) {
            return;
        }

        $message = $target === BuildingCategory::Commercial
            ? 'Não é possível trocar para comercial enquanto existir pavimento residencial.'
            : 'Não é possível trocar para residencial enquanto existir pavimento comercial ou loja no hall.';

        throw ValidationException::withMessages([
            'category' => $message,
        ]);
    }

    private function buildingHasFloorKind(Building $building, FloorKind $kind): bool
    {
        return $building->towers()
            ->whereHas('floors', function ($query) use ($kind): void {
                $query->where('kind', $kind);
            })
            ->exists();
    }

    private function buildingHasHallShop(Building $building): bool
    {
        return $building->units()
            ->where('role', UnitRole::Habitable)
            ->whereHas('floorRecord', function ($query): void {
                $query->where('kind', FloorKind::Hall);
            })
            ->exists();
    }

    private function assertPriceModeCanChange(Building $building): void
    {
        $pricedUnit = $building->units()
            ->where(function ($query): void {
                $query->whereNotNull('price_base')->orWhereNotNull('price');
            })
            ->exists();

        if ($pricedUnit) {
            throw ValidationException::withMessages([
                'price_mode' => 'O modo de preço trava depois que uma unidade recebe valor.',
            ]);
        }
    }

    public function destroy(Request $request, Building $building): JsonResponse
    {
        $this->authorize('delete', $building);

        $this->activityCatalog->recordBuildingDeleted($request->user(), $building);
        $building->delete();

        return response()->json(null, 204);
    }

    /**
     * @param  Collection<int, int>  $buildingIds
     * @return Collection<int, Collection<string, int>>
     */
    private function summariesForBuildings(Collection $buildingIds): Collection
    {
        if ($buildingIds->isEmpty()) {
            return collect();
        }

        return Unit::query()
            ->whereIn('building_id', $buildingIds)
            ->selectRaw('building_id, status, COUNT(*) as aggregate')
            ->groupBy('building_id', 'status')
            ->get()
            ->groupBy('building_id')
            ->map(fn ($rows) => $rows->mapWithKeys(fn ($row) => [
                $row->status instanceof UnitStatus ? $row->status->value : (string) $row->status => (int) $row->aggregate,
            ]));
    }
}
