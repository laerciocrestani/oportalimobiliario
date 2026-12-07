<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('buildings', function (Blueprint $table) {
            $table->date('delivery_month')->nullable();
            $table->boolean('ready_to_move')->default(false);
        });

        Schema::table('towers', function (Blueprint $table) {
            $table->date('delivery_month')->nullable();
            $table->boolean('ready_to_move')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('buildings', function (Blueprint $table) {
            $table->dropColumn(['delivery_month', 'ready_to_move']);
        });

        Schema::table('towers', function (Blueprint $table) {
            $table->dropColumn(['delivery_month', 'ready_to_move']);
        });
    }
};
