<?php

use App\Support\PortalUrl;

it('keeps the local spa ports when the api runs on localhost', function (string $appUrl) {
    expect(PortalUrl::fromAppUrl($appUrl, 'construtora'))->toBe('http://construtora.localhost:5173')
        ->and(PortalUrl::fromAppUrl($appUrl, 'corretor'))->toBe('http://corretor.localhost:5173')
        ->and(PortalUrl::fromAppUrl($appUrl, 'admin'))->toBe('http://admin.localhost:5173');
})->with([
    'api.localhost' => 'http://api.localhost:8011',
    'localhost' => 'http://localhost',
    'backend' => 'http://backend:8000',
]);

it('derives production portal hosts from the api host without the api port', function () {
    expect(PortalUrl::fromAppUrl('https://api.oportalimobiliario.com.br', 'construtora'))
        ->toBe('https://construtora.oportalimobiliario.com.br')
        ->and(PortalUrl::fromAppUrl('https://api.oportalimobiliario.com.br', 'corretor'))
        ->toBe('https://corretor.oportalimobiliario.com.br')
        ->and(PortalUrl::fromAppUrl('https://api.oportalimobiliario.com.br', 'admin'))
        ->toBe('https://admin.oportalimobiliario.com.br');
});
