<?php

/**
 * @see REQ-DAC-018
 * @see REQ-DAC-021
 * @see REQ-DAC-023
 */
use App\Models\Dation;
use App\Models\DationMedia;
use App\Models\Tenant;
use App\Models\User;
use App\Services\DationService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    Storage::fake('local');
});

it('uploads an image and downloads the file', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $created = $this->post("/api/builder/dations/{$dation->id}/media", [
        'file' => UploadedFile::fake()->create('fachada.jpg', 100, 'image/jpeg'),
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('original_name', 'fachada.jpg')
        ->assertJsonPath('mime_type', 'image/jpeg')
        ->assertJsonPath('sort_order', 0)
        ->assertJsonMissingPath('category');

    $media = DationMedia::query()->first();

    expect($media)->not->toBeNull()
        ->and($media->path)->toStartWith("dations/{$dation->id}/")
        ->and($dation->fresh()?->coverMedia?->id)->toBe($media->id);

    Storage::disk('local')->assertExists($media->path);

    $download = $this->get("/api/builder/dations/{$dation->id}/media/{$created->json('id')}/file")
        ->assertOk();

    expect($download->headers->get('content-type'))->toContain('image/jpeg')
        ->and($download->headers->get('content-disposition'))->toContain('fachada.jpg');
});

it('rejects a pdf', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->post("/api/builder/dations/{$dation->id}/media", [
        'file' => UploadedFile::fake()->create('planta.pdf', 100, 'application/pdf'),
    ], ['Accept' => 'application/json'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['file']);

    expect(DationMedia::query()->count())->toBe(0);
});

it('rejects media from another tenant', function () {
    $alpha = Tenant::factory()->create();
    $beta = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($alpha)->create();
    $dation = Dation::factory()->for($beta)->create();
    $media = DationMedia::factory()->for($dation)->create([
        'path' => "dations/{$dation->id}/foto.jpg",
    ]);

    Storage::disk('local')->put($media->path, 'foto');

    Sanctum::actingAs($user);

    $this->post("/api/builder/dations/{$dation->id}/media", [
        'file' => UploadedFile::fake()->create('fachada.jpg', 100, 'image/jpeg'),
    ], ['Accept' => 'application/json'])->assertForbidden();

    $this->get("/api/builder/dations/{$dation->id}/media/{$media->id}/file")->assertForbidden();
    $this->deleteJson("/api/builder/dations/{$dation->id}/media/{$media->id}")->assertForbidden();

    expect(DationMedia::query()->count())->toBe(1);
    Storage::disk('local')->assertExists($media->path);
});

it('sets the cover from the media order', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create();
    $first = DationMedia::factory()->for($dation)->create(['sort_order' => 0, 'original_name' => 'capa.jpg']);
    $second = DationMedia::factory()->for($dation)->create(['sort_order' => 1, 'original_name' => 'fundo.jpg']);

    Sanctum::actingAs($user);

    $this->patchJson("/api/builder/dations/{$dation->id}/media/order", [
        'ids' => [$second->id, $first->id],
    ])->assertOk()
        ->assertJsonPath('0.id', $second->id)
        ->assertJsonPath('0.sort_order', 0)
        ->assertJsonPath('1.id', $first->id)
        ->assertJsonPath('1.sort_order', 1)
        ->assertJsonMissingPath('0.category');

    expect($dation->fresh()?->coverMedia?->id)->toBe($second->id)
        ->and($first->fresh()?->sort_order)->toBe(1)
        ->and($second->fresh()?->sort_order)->toBe(0);
});

it('unpublishes when the last photo is deleted and removes files when the dation is deleted', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $published = Dation::factory()->for($tenant)->create([
        'published' => true,
        'published_at' => now(),
    ]);
    $lastPhoto = DationMedia::factory()->for($published)->create([
        'path' => "dations/{$published->id}/ultima.jpg",
        'sort_order' => 0,
    ]);
    $kept = Dation::factory()->for($tenant)->create();
    $keptPhoto = DationMedia::factory()->for($kept)->create([
        'path' => "dations/{$kept->id}/fica.jpg",
    ]);

    Storage::disk('local')->put($lastPhoto->path, 'ultima');
    Storage::disk('local')->put($keptPhoto->path, 'fica');

    Sanctum::actingAs($user);

    $this->deleteJson("/api/builder/dations/{$published->id}/media/{$lastPhoto->id}")
        ->assertNoContent();

    $fresh = $published->fresh();

    expect($fresh?->published)->toBeFalse()
        ->and($fresh?->published_at)->toBeNull()
        ->and($fresh?->media()->exists())->toBeFalse();

    Storage::disk('local')->assertMissing($lastPhoto->path);

    $this->deleteJson("/api/builder/dations/{$kept->id}")
        ->assertNoContent();

    expect(Dation::query()->find($kept->id))->toBeNull();
    Storage::disk('local')->assertMissing($keptPhoto->path);
});

it('removes the empty dation directory after the last photo and after the ficha', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $last = Dation::factory()->for($tenant)->create();
    $onlyPhoto = DationMedia::factory()->for($last)->create([
        'path' => "dations/{$last->id}/unica.jpg",
    ]);
    $withTwo = Dation::factory()->for($tenant)->create();
    $firstPhoto = DationMedia::factory()->for($withTwo)->create([
        'path' => "dations/{$withTwo->id}/a.jpg",
        'sort_order' => 0,
    ]);
    $secondPhoto = DationMedia::factory()->for($withTwo)->create([
        'path' => "dations/{$withTwo->id}/b.jpg",
        'sort_order' => 1,
    ]);
    $ficha = Dation::factory()->for($tenant)->create();
    $cover = DationMedia::factory()->for($ficha)->create([
        'path' => "dations/{$ficha->id}/capa.jpg",
    ]);

    Storage::disk('local')->put($onlyPhoto->path, 'unica');
    Storage::disk('local')->put($firstPhoto->path, 'a');
    Storage::disk('local')->put($secondPhoto->path, 'b');
    Storage::disk('local')->put($cover->path, 'capa');

    Sanctum::actingAs($user);

    $this->deleteJson("/api/builder/dations/{$last->id}/media/{$onlyPhoto->id}")
        ->assertNoContent();

    Storage::disk('local')->assertMissing($onlyPhoto->path);
    expect(Storage::disk('local')->directoryExists("dations/{$last->id}"))->toBeFalse();

    $this->deleteJson("/api/builder/dations/{$withTwo->id}/media/{$firstPhoto->id}")
        ->assertNoContent();

    Storage::disk('local')->assertMissing($firstPhoto->path);
    Storage::disk('local')->assertExists($secondPhoto->path);
    expect(Storage::disk('local')->directoryExists("dations/{$withTwo->id}"))->toBeTrue();

    $this->deleteJson("/api/builder/dations/{$ficha->id}")
        ->assertNoContent();

    Storage::disk('local')->assertMissing($cover->path);
    expect(Storage::disk('local')->directoryExists("dations/{$ficha->id}"))->toBeFalse()
        ->and(Storage::disk('local')->directoryExists("dations/{$withTwo->id}"))->toBeTrue();
});

it('stores the extension from the validated mime instead of the file name', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    $this->post("/api/builder/dations/{$dation->id}/media", [
        'file' => UploadedFile::fake()->create('fachada.jpeg', 100, 'image/jpeg'),
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('mime_type', 'image/jpeg')
        ->assertJsonPath('original_name', 'fachada.jpeg');

    $media = DationMedia::query()->first();

    expect($media?->path)->toEndWith('.jpg');
    Storage::disk('local')->assertExists($media->path);
});

it('assigns the next sort order after the current maximum', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create();
    DationMedia::factory()->for($dation)->create(['sort_order' => 4]);

    Sanctum::actingAs($user);

    $this->post("/api/builder/dations/{$dation->id}/media", [
        'file' => UploadedFile::fake()->create('a.jpg', 100, 'image/jpeg'),
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('sort_order', 5);

    $this->post("/api/builder/dations/{$dation->id}/media", [
        'file' => UploadedFile::fake()->create('b.png', 100, 'image/png'),
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('sort_order', 6);

    expect($dation->media()->orderBy('sort_order')->pluck('sort_order')->all())->toBe([4, 5, 6]);
});

it('deletes the stored file when the media row fails', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $dation = Dation::factory()->for($tenant)->create();

    Sanctum::actingAs($user);

    DationMedia::creating(function (): void {
        throw new RuntimeException('insert falhou');
    });

    try {
        $this->post("/api/builder/dations/{$dation->id}/media", [
            'file' => UploadedFile::fake()->create('fachada.jpg', 100, 'image/jpeg'),
        ], ['Accept' => 'application/json'])->assertInternalServerError();
    } finally {
        DationMedia::getEventDispatcher()->forget('eloquent.creating: '.DationMedia::class);
    }

    expect(DationMedia::query()->count())->toBe(0);
    expect(Storage::disk('local')->allFiles())->toBe([]);
});

it('keeps the file when deleting the photo rolls back', function () {
    $tenant = Tenant::factory()->create();
    $user = User::factory()->builder()->withBuilderPermissions()->for($tenant)->create();
    $published = Dation::factory()->for($tenant)->create([
        'published' => true,
        'published_at' => now(),
    ]);
    $photo = DationMedia::factory()->for($published)->create([
        'path' => "dations/{$published->id}/ultima.jpg",
        'sort_order' => 0,
    ]);

    Storage::disk('local')->put($photo->path, 'ultima');

    Sanctum::actingAs($user);

    $this->mock(DationService::class, function ($mock): void {
        $mock->shouldReceive('unpublish')->once()->andThrow(new RuntimeException('falhou'));
    });

    $this->deleteJson("/api/builder/dations/{$published->id}/media/{$photo->id}")
        ->assertInternalServerError();

    expect(DationMedia::query()->whereKey($photo->id)->exists())->toBeTrue()
        ->and($published->fresh()?->published)->toBeTrue();

    Storage::disk('local')->assertExists($photo->path);
});
