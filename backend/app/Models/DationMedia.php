<?php

namespace App\Models;

use Database\Factories\DationMediaFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'dation_id',
    'path',
    'original_name',
    'mime_type',
    'size_bytes',
    'sort_order',
])]
class DationMedia extends Model
{
    /** @use HasFactory<DationMediaFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    public function dation(): BelongsTo
    {
        return $this->belongsTo(Dation::class);
    }
}
