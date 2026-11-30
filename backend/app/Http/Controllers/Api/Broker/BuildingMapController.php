<?php

namespace App\Http\Controllers\Api\Broker;

use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Policies\BuildingMediaPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class BuildingMapController extends Controller
{
    public function __construct(private BuildingMediaPolicy $policy) {}

    public function show(Request $request, Building $building): JsonResponse
    {
        if (! $this->policy->viewBrokerAny($request->user(), $building)) {
            abort(403);
        }

        $query = $this->addressQuery($building);

        if ($query === '') {
            return response()->json([
                'message' => 'Endereço não informado.',
            ], 404);
        }

        $point = $this->geocode($query);

        if ($point === null) {
            return response()->json([
                'message' => 'Não foi possível localizar o endereço no mapa.',
            ], 404);
        }

        return response()->json($point);
    }

    private function addressQuery(Building $building): string
    {
        $parts = collect([
            $building->street,
            $building->number,
            $building->neighborhood,
            $building->city,
            $building->state,
        ])->filter(fn (mixed $part): bool => is_string($part) && trim($part) !== '')
            ->map(fn (string $part): string => trim($part));

        if ($parts->isEmpty()) {
            return '';
        }

        return $parts->push('Brasil')->implode(', ');
    }

    /**
     * @return array{latitude: float, longitude: float, label: string}|null
     */
    private function geocode(string $query): ?array
    {
        $key = 'osm-geocode:'.hash('sha256', $query);
        $cached = Cache::get($key);

        if (is_array($cached) && isset($cached['latitude'], $cached['longitude'], $cached['label'])) {
            return $cached;
        }

        $response = Http::withHeaders([
            'User-Agent' => 'Oportalimobiliario/1.0 (broker building map)',
            'Accept-Language' => 'pt-BR',
        ])->timeout(8)->get('https://nominatim.openstreetmap.org/search', [
            'format' => 'jsonv2',
            'limit' => 1,
            'q' => $query,
        ]);

        $hit = $response->successful() ? $response->json('0') : null;

        if (! is_array($hit) || ! isset($hit['lat'], $hit['lon'])) {
            return null;
        }

        $point = [
            'latitude' => (float) $hit['lat'],
            'longitude' => (float) $hit['lon'],
            'label' => is_string($hit['display_name'] ?? null) && $hit['display_name'] !== ''
                ? $hit['display_name']
                : $query,
        ];

        Cache::put($key, $point, now()->addDay());

        return $point;
    }
}
