<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Reescreve o valor antigo `house_and_lot` e a fileira dupla desses empreendimentos.
 *
 * @see REQ-TIPO-002
 * @see REQ-TIPO-010
 */
final class BuildingCommercialFormMigration
{
    public static function rewriteStoredForms(): void
    {
        $buildingIds = DB::table('buildings')->where('form', 'house_and_lot')->pluck('id');

        if ($buildingIds->isEmpty()) {
            return;
        }

        $blocks = DB::table('blocks')
            ->whereIn('building_id', $buildingIds)
            ->where('layout', 'double')
            ->orderBy('sort_order')
            ->get();

        foreach ($blocks as $block) {
            $unitIds = DB::table('units')
                ->where('block_id', $block->id)
                ->orderBy('sort_order')
                ->orderBy('grid_column')
                ->orderBy('code')
                ->pluck('id');

            foreach ($unitIds as $index => $unitId) {
                DB::table('units')->where('id', $unitId)->update([
                    'grid_column' => 1,
                    'sort_order' => $index,
                ]);
            }

            DB::table('blocks')->where('id', $block->id)->update([
                'layout' => 'single',
            ]);
        }

        DB::table('buildings')->whereIn('id', $buildingIds)->update([
            'form' => 'semi_detached',
        ]);
    }
}
