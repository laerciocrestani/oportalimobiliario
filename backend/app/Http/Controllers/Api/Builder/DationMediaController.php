<?php

namespace App\Http\Controllers\Api\Builder;

use App\Http\Controllers\Controller;
use App\Models\Dation;
use App\Models\DationMedia;
use App\Services\DationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * @see REQ-DAC-018
 * @see REQ-DAC-021
 * @see REQ-DAC-023
 */
class DationMediaController extends Controller
{
    public function __construct(
        private readonly DationService $dations,
    ) {}

    public function store(Request $request, Dation $dation): JsonResponse
    {
        $this->authorize('update', $dation);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimetypes:image/jpeg,image/png,image/webp', 'max:5120'],
        ]);

        /** @var UploadedFile $file */
        $file = $validated['file'];
        $mime = (string) $file->getMimeType();
        $path = sprintf(
            'dations/%s/%s.%s',
            $dation->id,
            Str::uuid(),
            $this->extensionFromMime($mime),
        );

        Storage::disk('local')->put($path, $file->get());

        try {
            $media = DB::transaction(function () use ($dation, $file, $path, $mime): DationMedia {
                Dation::query()->withoutGlobalScope('tenant')->whereKey($dation->id)->lockForUpdate()->first();

                $max = $dation->media()->max('sort_order');

                return $dation->media()->create([
                    'path' => $path,
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $mime,
                    'size_bytes' => (int) $file->getSize(),
                    'sort_order' => $max === null ? 0 : ((int) $max) + 1,
                ]);
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);

            throw $exception;
        }

        return response()->json($this->payload($media), 201);
    }

    public function order(Request $request, Dation $dation): JsonResponse
    {
        $this->authorize('update', $dation);

        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct'],
        ]);

        $media = $dation->media()->get()->keyBy('id');
        $ids = collect($validated['ids'])->map(fn (mixed $id): int => (int) $id)->values();

        if ($ids->count() !== $media->count() || $ids->diff($media->keys()->map(fn (mixed $id): int => (int) $id))->isNotEmpty()) {
            throw ValidationException::withMessages([
                'ids' => 'Informe todas as fotos da ficha, da capa para a última.',
            ]);
        }

        DB::transaction(function () use ($ids, $media): void {
            foreach ($ids as $sortOrder => $id) {
                $media[$id]->update(['sort_order' => $sortOrder]);
            }
        });

        return response()->json($this->gallery($dation));
    }

    public function destroy(Dation $dation, DationMedia $media): JsonResponse
    {
        $this->ensureMediaBelongsToDation($dation, $media);
        $this->authorize('delete', $dation);

        $path = $media->path;

        DB::transaction(function () use ($dation, $media): void {
            $media->delete();

            if ($dation->published && ! $dation->media()->exists()) {
                $this->dations->unpublish($dation);
            }
        });

        Storage::disk('local')->delete($path);

        if (! $dation->media()->exists()) {
            $this->dations->removeEmptyDirectory((string) $dation->id);
        }

        return response()->json(null, 204);
    }

    public function file(Dation $dation, DationMedia $media): StreamedResponse
    {
        $this->ensureMediaBelongsToDation($dation, $media);
        $this->authorize('view', $dation);

        return Storage::disk('local')->response($media->path, $media->original_name, [
            'Content-Type' => $media->mime_type,
        ]);
    }

    private function extensionFromMime(string $mime): string
    {
        return match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => throw ValidationException::withMessages([
                'file' => 'Envie uma imagem JPEG, PNG ou WebP.',
            ]),
        };
    }

    private function ensureMediaBelongsToDation(Dation $dation, DationMedia $media): void
    {
        if ((string) $media->dation_id !== (string) $dation->id) {
            abort(404);
        }
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function gallery(Dation $dation): array
    {
        return $dation->media()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (DationMedia $media): array => $this->payload($media))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(DationMedia $media): array
    {
        return [
            'id' => $media->id,
            'original_name' => $media->original_name,
            'mime_type' => $media->mime_type,
            'size_bytes' => $media->size_bytes,
            'sort_order' => $media->sort_order,
        ];
    }
}
