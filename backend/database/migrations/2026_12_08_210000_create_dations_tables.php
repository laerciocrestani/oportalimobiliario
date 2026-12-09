<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('kind')->nullable();
            $table->decimal('price_brl', 14, 2)->nullable();
            $table->string('zip', 8)->nullable();
            $table->string('street')->nullable();
            $table->string('number', 30)->nullable();
            $table->string('complement')->nullable();
            $table->string('neighborhood')->nullable();
            $table->string('city')->nullable();
            $table->string('state', 2)->nullable();
            $table->string('occupancy')->nullable();
            $table->string('encumbrance')->nullable();
            $table->text('encumbrance_notes')->nullable();
            $table->string('registry_number')->nullable();
            $table->string('previous_owner_name')->nullable();
            $table->string('previous_owner_cpf', 11)->nullable();
            $table->decimal('land_area_m2', 10, 2)->nullable();
            $table->decimal('built_area_m2', 10, 2)->nullable();
            $table->decimal('private_area_m2', 10, 2)->nullable();
            $table->string('topography')->nullable();
            $table->boolean('walled')->nullable();
            $table->unsignedTinyInteger('bedrooms')->nullable();
            $table->unsignedTinyInteger('suites')->nullable();
            $table->unsignedTinyInteger('bathrooms')->nullable();
            $table->unsignedTinyInteger('parking_spaces')->nullable();
            $table->unsignedSmallInteger('floor_number')->nullable();
            $table->string('condominium_name')->nullable();
            $table->text('description')->nullable();
            $table->boolean('published')->default(false);
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'updated_at']);
            $table->index(['tenant_id', 'published']);
        });

        Schema::create('dation_amenity', function (Blueprint $table) {
            $table->foreignUuid('dation_id');
            $table->foreignId('amenity_id');
            $table->primary(['dation_id', 'amenity_id']);

            $table->foreign('dation_id')->references('id')->on('dations')->cascadeOnDelete();
            $table->foreign('amenity_id')->references('id')->on('amenities')->cascadeOnDelete();
        });

        Schema::create('dation_media', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('dation_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('original_name');
            $table->string('mime_type');
            $table->unsignedBigInteger('size_bytes');
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['dation_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dation_media');
        Schema::dropIfExists('dation_amenity');
        Schema::dropIfExists('dations');
    }
};
