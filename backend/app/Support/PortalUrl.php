<?php

namespace App\Support;

class PortalUrl
{
    public static function fromAppUrl(string $appUrl, string $subdomain): string
    {
        $parts = parse_url($appUrl) ?: [];
        $host = is_string($parts['host'] ?? null) ? $parts['host'] : 'api.localhost';
        $scheme = is_string($parts['scheme'] ?? null) ? $parts['scheme'] : 'http';

        if (self::isLocalHost($host)) {
            return "http://{$subdomain}.localhost:5173";
        }

        $apex = str_starts_with($host, 'api.') ? substr($host, 4) : $host;

        return "{$scheme}://{$subdomain}.{$apex}";
    }

    private static function isLocalHost(string $host): bool
    {
        return in_array($host, ['localhost', '127.0.0.1', 'api.localhost', 'backend'], true)
            || str_ends_with($host, '.localhost');
    }
}
