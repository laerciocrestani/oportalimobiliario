<?php

use App\Support\PortalUrl;

$appUrl = (string) env('APP_URL', 'http://api.localhost:8011');

return [
    'pre_reservation_ttl_minutes' => (int) env('OPIM_PRE_RESERVATION_TTL_MINUTES', 10),
    'proposal_draft_ttl_minutes' => (int) env('OPIM_PROPOSAL_DRAFT_TTL_MINUTES', 20),
    'proposal_review_business_hours' => (int) env('OPIM_PROPOSAL_REVIEW_BUSINESS_HOURS', 48),
    'pre_reservation_hold_hours' => (int) env('OPIM_PRE_RESERVATION_HOLD_HOURS', 48),
    'reservation_ttl_hours' => (int) env('OPIM_RESERVATION_TTL_HOURS', 48),
    'deposit_window_hours' => (int) env('OPIM_DEPOSIT_WINDOW_HOURS', env('OPIM_RESERVATION_TTL_HOURS', 48)),

    // Portais seguem o host de APP_URL. FRONTEND_*_URL só entra quando estiver preenchida.
    'frontend_urls' => [
        'builder' => env('FRONTEND_BUILDER_URL') ?: PortalUrl::fromAppUrl($appUrl, 'construtora'),
        'broker' => env('FRONTEND_BROKER_URL') ?: PortalUrl::fromAppUrl($appUrl, 'corretor'),
        'admin' => env('FRONTEND_ADMIN_URL') ?: PortalUrl::fromAppUrl($appUrl, 'admin'),
    ],

    'llm' => [
        'provider' => env('OPIM_LLM_PROVIDER', 'gemini'),
        'timeout' => (int) env('OPIM_LLM_TIMEOUT', 8),
        'gemini_api_key' => env('GEMINI_API_KEY'),
        'gemini_model' => env('OPIM_GEMINI_MODEL', 'gemini-2.0-flash'),
        'openai_api_key' => env('OPENAI_API_KEY'),
        'openai_model' => env('OPIM_OPENAI_MODEL', 'gpt-4o-mini'),
    ],

    'incc' => [
        // BCB SGS 7456 is INCC-M monthly variation %. The job only persists number-index values.
        'bcb_series_id' => (int) env('OPIM_INCC_BCB_SERIES_ID', 7456),
        'bcb_timeout' => (int) env('OPIM_INCC_BCB_TIMEOUT', 5),
    ],
];
