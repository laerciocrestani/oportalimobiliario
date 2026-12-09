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

    /**
     * Reversão parcial, só para o que o código antigo entende.
     *
     * - `semi_detached` volta a `house_and_lot` e a casa do lote volta como geminada.
     * - A categoria original do lote (casa, sobrado) e a quadra dupla já reescrita não voltam. Os dados antigos se perderam na ida.
     * - Casa e Sobrados não existem no código antigo. Com qualquer um deles gravado, a reversão é recusada e nada muda.
     */
    public function down(): void
    {
        $unsupported = DB::table('buildings')->whereIn('form', ['house', 'townhouse'])->count();

        if ($unsupported > 0) {
            throw new RuntimeException(
                "Reversão recusada: {$unsupported} empreendimento(s) em Casa ou Sobrados não existem no esquema anterior. "
                .'Mude ou remova esses empreendimentos antes de reverter.'
            );
        }

        Schema::table('unit_houses', function (Blueprint $table) {
            $table->string('category')->default('semi_detached')->after('unit_id');
        });

        DB::table('buildings')->where('form', 'semi_detached')->update([
            'form' => 'house_and_lot',
        ]);
    }
};
