<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('unit_plots', function (Blueprint $table) {
            $table->decimal('rear_m', 10, 2)->nullable()->after('frontage_m');
            $table->decimal('left_side_m', 10, 2)->nullable()->after('rear_m');
            $table->decimal('right_side_m', 10, 2)->nullable()->after('left_side_m');
        });

        Schema::table('unit_plots', function (Blueprint $table) {
            $table->dropColumn('depth_m');
        });
    }

    public function down(): void
    {
        Schema::table('unit_plots', function (Blueprint $table) {
            $table->decimal('depth_m', 10, 2)->nullable()->after('frontage_m');
            $table->dropColumn(['rear_m', 'left_side_m', 'right_side_m']);
        });
    }
};
