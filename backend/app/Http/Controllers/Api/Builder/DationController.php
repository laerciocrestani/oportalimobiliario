<?php

namespace App\Http\Controllers\Api\Builder;

use App\Http\Controllers\Controller;
use App\Http\Requests\Builder\StoreDationRequest;
use App\Http\Requests\Builder\UpdateDationRequest;
use App\Models\Dation;
use App\Models\DationMedia;
use App\Models\User;
use App\Services\DationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * @see REQ-DAC-001
 * @see REQ-DAC-002
 * @see REQ-DAC-004
 * @see REQ-DAC-007
 * @see REQ-DAC-008
 * @see REQ-DAC-013
 * @see REQ-DAC-019
 * @see REQ-DAC-020
 * @see REQ-DAC-022
 * @see REQ-DAC-023
 * @see REQ-DAC-024
 */
class DationController extends Controller
{
    /**
     * Mesmo tamanho da lista de atividade do portal da construtora.
     */
    private const DEFAULT_PER_PAGE = 15;

    public function __construct(
        private readonly DationService $dations,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Dation::class);

        $data = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $dations = Dation::query()
            ->when($this->addressSearch($request), function (Builder $query, string $term): void {
                $like = '%'.addcslashes($term, '%_\\').'%';

                $query->where(function (Builder $query) use ($like): void {
                    $query->where('street', 'like', $like)
                        ->orWhere('number', 'like', $like)
                        ->orWhere('neighborhood', 'like', $like)
                        ->orWhere('city', 'like', $like)
                        ->orWhere('state', 'like', $like);
                });
            })
            ->latest('updated_at')
            ->latest('id')
            ->paginate((int) ($data['per_page'] ?? self::DEFAULT_PER_PAGE))
            ->through(fn (Dation $dation): array => $this->summary($dation));

        return response()->json($dations);
    }

    public function store(StoreDationRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $dation = $this->dations->create($user, $request->validated());

        return response()->json($this->detail($dation), 201);
    }

    public function show(Dation $dation): JsonResponse
    {
        $this->authorize('view', $dation);

        return response()->json($this->detail($dation));
    }

    public function update(UpdateDationRequest $request, Dation $dation): JsonResponse
    {
        $dation = $this->dations->update($dation, $request->validated());

        return response()->json($this->detail($dation));
    }

    public function destroy(Dation $dation): JsonResponse
    {
        $this->authorize('delete', $dation);

        $this->dations->delete($dation);

        return response()->json(null, 204);
    }

    public function publish(Dation $dation): JsonResponse
    {
        $this->authorize('update', $dation);

        $dation = $this->dations->publish($dation);

        return response()->json($this->detail($dation));
    }

    public function unpublish(Dation $dation): JsonResponse
    {
        $this->authorize('update', $dation);

        $dation = $this->dations->unpublish($dation);

        return response()->json($this->detail($dation));
    }

    private function addressSearch(Request $request): string
    {
        return trim((string) $request->query('q', ''));
    }

    /**
     * @return array<string, mixed>
     */
    private function summary(Dation $dation): array
    {
        return [
            'id' => $dation->id,
            'label' => $dation->listLabel(),
            'kind' => $dation->kind?->value,
            'price_brl' => $dation->price_brl,
            'status' => $dation->published ? 'published' : 'draft',
            'city' => $dation->city,
            'neighborhood' => $dation->neighborhood,
            'updated_at' => $dation->updated_at?->toJSON(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function detail(Dation $dation): array
    {
        $dation->load(['amenities:id', 'media']);

        return [
            ...$this->summary($dation),
            'zip' => $dation->zip,
            'street' => $dation->street,
            'number' => $dation->number,
            'complement' => $dation->complement,
            'state' => $dation->state,
            'occupancy' => $dation->occupancy?->value,
            'encumbrance' => $dation->encumbrance?->value,
            'encumbrance_notes' => $dation->encumbrance_notes,
            'registry_number' => $dation->registry_number,
            'previous_owner_name' => $dation->previous_owner_name,
            'previous_owner_cpf' => $dation->previous_owner_cpf,
            'land_area_m2' => $dation->land_area_m2,
            'built_area_m2' => $dation->built_area_m2,
            'private_area_m2' => $dation->private_area_m2,
            'topography' => $dation->topography?->value,
            'walled' => $dation->walled,
            'bedrooms' => $dation->bedrooms,
            'suites' => $dation->suites,
            'bathrooms' => $dation->bathrooms,
            'parking_spaces' => $dation->parking_spaces,
            'floor_number' => $dation->floor_number,
            'condominium_name' => $dation->condominium_name,
            'description' => $dation->description,
            'amenity_ids' => $dation->amenities->pluck('id')->map(fn (mixed $id): int => (int) $id)->values()->all(),
            'published_at' => $dation->published_at?->toJSON(),
            'media' => $dation->media->map(fn (DationMedia $media): array => [
                'id' => $media->id,
                'original_name' => $media->original_name,
                'mime_type' => $media->mime_type,
                'size_bytes' => $media->size_bytes,
                'sort_order' => $media->sort_order,
            ])->values()->all(),
        ];
    }
}
