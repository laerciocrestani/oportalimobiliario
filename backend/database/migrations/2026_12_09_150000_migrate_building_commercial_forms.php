<?php

use App\Support\BuildingCommercialFormMigration;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        BuildingCommercialFormMigration::rewriteStoredForms();

        Schema::table('unit_houses', function (Blueprint $table) {
            $table->dropColumn('category');
        });
    }

    public function down(): void
    {
        Schema::table('unit_houses', function (Blueprint $table) {
            $table->string('category')->nullable()->after('unit_id');
        });

        DB::table('buildings')->where('form', 'semi_detached')->update([
            'form' => 'house_and_lot',
        ]);
    }
};
