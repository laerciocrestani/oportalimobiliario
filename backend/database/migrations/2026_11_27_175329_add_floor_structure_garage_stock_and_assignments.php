<?php

use App\Support\FloorRoleBackfill;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('units', function (Blueprint $table) {
            $table->string('role')->default('habitable');
            $table->boolean('no_garage')->default(false);
            $table->foreignUuid('garage_floor_id')->nullable()->constrained('floors')->nullOnDelete();
        });

        Schema::create('floor_garage_stocks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('floor_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('garage_floor_id')->constrained('floors')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['floor_id', 'garage_floor_id']);
        });

        Schema::create('unit_garage_assignments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('unit_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('garage_unit_id')->constrained('units')->cascadeOnDelete();
            $table->timestamps();

            $table->unique('garage_unit_id');
        });

        FloorRoleBackfill::run();
    }

    public function down(): void
    {
        Schema::dropIfExists('unit_garage_assignments');
        Schema::dropIfExists('floor_garage_stocks');

        Schema::table('units', function (Blueprint $table) {
            $table->dropConstrainedForeignId('garage_floor_id');
            $table->dropColumn(['role', 'no_garage']);
        });
    }
};
