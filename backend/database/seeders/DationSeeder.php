<?php

namespace Database\Seeders;

use App\Enums\DationKind;
use App\Models\Dation;
use App\Models\Tenant;
use Illuminate\Database\Seeder;

class DationSeeder extends Seeder
{
    public const TENANT_SLUG = 'construtora-alpha';

    public const STREET = 'Rua Santo Antão';

    public const NUMBER = '100';

    public const NEIGHBORHOOD = 'Santo Antão';

    public const CITY = 'Bento Gonçalves';

    public function run(): void
    {
        $tenant = Tenant::query()->where('slug', self::TENANT_SLUG)->first();

        if ($tenant === null) {
            return;
        }

        Dation::query()->firstOrCreate(
            [
                'tenant_id' => $tenant->id,
                'street' => self::STREET,
                'number' => self::NUMBER,
                'neighborhood' => self::NEIGHBORHOOD,
                'city' => self::CITY,
            ],
            [
                'kind' => DationKind::House,
                'state' => 'RS',
                'price_brl' => '200000.00',
                'published' => false,
                'published_at' => null,
            ],
        );
    }
}
