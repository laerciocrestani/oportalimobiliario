<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('buildings', function (Blueprint $table) {
            $table->string('form')->default('vertical')->after('category');
        });

        Schema::create('blocks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('building_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('layout');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['tenant_id', 'building_id']);
        });

        Schema::table('units', function (Blueprint $table) {
            $table->foreignUuid('block_id')->nullable()->after('tower_id')->constrained('blocks')->cascadeOnDelete();
            $table->unsignedTinyInteger('grid_column')->nullable()->after('block_id');
            $table->unsignedInteger('sort_order')->default(0)->after('grid_column');
        });

        Schema::table('units', function (Blueprint $table) {
            $table->foreignUuid('tower_id')->nullable()->change();
            $table->unique(['block_id', 'code']);
        });

        if (Schema::getConnection()->getDriverName() === 'pgsql') {
            DB::statement('alter table units add constraint units_structure_parent_check check ((tower_id is not null and block_id is null) or (tower_id is null and block_id is not null))');
        }

        Schema::create('unit_plots', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('unit_id')->unique()->constrained()->cascadeOnDelete();
            $table->decimal('area_m2', 10, 2)->nullable();
            $table->decimal('frontage_m', 10, 2)->nullable();
            $table->decimal('depth_m', 10, 2)->nullable();
            $table->boolean('corner')->default(false);
            $table->timestamps();
        });

        Schema::create('unit_houses', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('unit_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('category');
            $table->decimal('built_area_m2', 10, 2)->nullable();
            $table->unsignedTinyInteger('bedrooms')->nullable();
            $table->unsignedTinyInteger('suites')->nullable();
            $table->unsignedTinyInteger('bathrooms')->nullable();
            $table->unsignedTinyInteger('powder_rooms')->nullable();
            $table->unsignedTinyInteger('balconies')->nullable();
            $table->unsignedTinyInteger('parking_spaces');
            $table->string('solar_position')->nullable();
            $table->string('sun_period')->nullable();
            $table->string('ceiling_type')->nullable();
            $table->string('opening_type')->nullable();
            $table->string('flooring_type')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('unit_houses');
        Schema::dropIfExists('unit_plots');

        if (Schema::getConnection()->getDriverName() === 'pgsql') {
            DB::statement('alter table units drop constraint if exists units_structure_parent_check');
        }

        Schema::table('units', function (Blueprint $table) {
            $table->dropUnique(['block_id', 'code']);
        });

        DB::table('units')->whereNull('tower_id')->delete();

        Schema::table('units', function (Blueprint $table) {
            $table->foreignUuid('tower_id')->nullable(false)->change();
            $table->dropConstrainedForeignId('block_id');
            $table->dropColumn(['grid_column', 'sort_order']);
        });

        Schema::dropIfExists('blocks');

        Schema::table('buildings', function (Blueprint $table) {
            $table->dropColumn('form');
        });
    }
};
