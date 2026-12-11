<?php

use App\Http\Controllers\Api\Admin\ActivityController as AdminActivityController;
use App\Http\Controllers\Api\Admin\AmenityController as AdminAmenityController;
use App\Http\Controllers\Api\Admin\InccIndexController as AdminInccIndexController;
use App\Http\Controllers\Api\Admin\TenantController as AdminTenantController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\Broker\ActivityController as BrokerActivityController;
use App\Http\Controllers\Api\Broker\BrokerInviteController as BrokerBrokerInviteController;
use App\Http\Controllers\Api\Broker\BrokerJoinController;
use App\Http\Controllers\Api\Broker\BrokerProfileController;
use App\Http\Controllers\Api\Broker\BuildingMapController as BrokerBuildingMapController;
use App\Http\Controllers\Api\Broker\BuildingMediaController as BrokerBuildingMediaController;
use App\Http\Controllers\Api\Broker\BuildingRequestController as BrokerBuildingRequestController;
use App\Http\Controllers\Api\Broker\BuyerLookupController as BrokerBuyerLookupController;
use App\Http\Controllers\Api\Broker\ClientController as BrokerClientController;
use App\Http\Controllers\Api\Broker\ReservationAttachmentController as BrokerReservationAttachmentController;
use App\Http\Controllers\Api\Broker\ReservationContractDataController as BrokerReservationContractDataController;
use App\Http\Controllers\Api\Broker\ReservationContractSignedController as BrokerReservationContractSignedController;
use App\Http\Controllers\Api\Broker\ReservationController;
use App\Http\Controllers\Api\Broker\ReservationDepositController as BrokerReservationDepositController;
use App\Http\Controllers\Api\Broker\ReservationKanbanController as BrokerReservationKanbanController;
use App\Http\Controllers\Api\Broker\ReservationMessageController as BrokerReservationMessageController;
use App\Http\Controllers\Api\Broker\ReservationProposalController as BrokerReservationProposalController;
use App\Http\Controllers\Api\Broker\ReservationProposalTemplateController as BrokerReservationProposalTemplateController;
use App\Http\Controllers\Api\Broker\ReservationTimelineController as BrokerReservationTimelineController;
use App\Http\Controllers\Api\Broker\UnitController as BrokerUnitController;
use App\Http\Controllers\Api\Builder\ActivityController as BuilderActivityController;
use App\Http\Controllers\Api\Builder\AmenityController as BuilderAmenityController;
use App\Http\Controllers\Api\Builder\BrokerController as BuilderBrokerController;
use App\Http\Controllers\Api\Builder\BrokerInviteController as BuilderBrokerInviteController;
use App\Http\Controllers\Api\Builder\BuildingAccessController;
use App\Http\Controllers\Api\Builder\BuildingController;
use App\Http\Controllers\Api\Builder\BuildingDescriptionController;
use App\Http\Controllers\Api\Builder\BuildingMediaController as BuilderBuildingMediaController;
use App\Http\Controllers\Api\Builder\BuildingRequestController as BuilderBuildingRequestController;
use App\Http\Controllers\Api\Builder\BuildingStructureController;
use App\Http\Controllers\Api\Builder\BuildingUnitGridController;
use App\Http\Controllers\Api\Builder\TenantNoteController;
use App\Http\Controllers\Api\Builder\CepController;
use App\Http\Controllers\Api\Builder\ContractIssueController;
use App\Http\Controllers\Api\Builder\ContractTemplateController;
use App\Http\Controllers\Api\Builder\DationController;
use App\Http\Controllers\Api\Builder\DationMediaController;
use App\Http\Controllers\Api\Builder\HouseAndLotStructureController;
use App\Http\Controllers\Api\Builder\HouseStructureController;
use App\Http\Controllers\Api\Builder\InccIndexController as BuilderInccIndexController;
use App\Http\Controllers\Api\Builder\ProposalIssueController;
use App\Http\Controllers\Api\Builder\ReservationAttachmentController as BuilderReservationAttachmentController;
use App\Http\Controllers\Api\Builder\ReservationContractSignedController as BuilderReservationContractSignedController;
use App\Http\Controllers\Api\Builder\ReservationContractValidateController as BuilderReservationContractValidateController;
use App\Http\Controllers\Api\Builder\ReservationController as BuilderReservationController;
use App\Http\Controllers\Api\Builder\ReservationDepositController as BuilderReservationDepositController;
use App\Http\Controllers\Api\Builder\ReservationHoldController as BuilderReservationHoldController;
use App\Http\Controllers\Api\Builder\ReservationKanbanController as BuilderReservationKanbanController;
use App\Http\Controllers\Api\Builder\ReservationMessageController as BuilderReservationMessageController;
use App\Http\Controllers\Api\Builder\ReservationProposalController as BuilderReservationProposalController;
use App\Http\Controllers\Api\Builder\ReservationTimelineController as BuilderReservationTimelineController;
use App\Http\Controllers\Api\Builder\ReservationWitnessController as BuilderReservationWitnessController;
use App\Http\Controllers\Api\Builder\SignatureSettingsController;
use App\Http\Controllers\Api\Builder\SubdivisionStructureController;
use App\Http\Controllers\Api\Builder\TeamMemberController;
use App\Http\Controllers\Api\Builder\TenantAdminSetupController;
use App\Http\Controllers\Api\Builder\TenantBrokerInviteLinkController;
use App\Http\Controllers\Api\Builder\TowerController;
use App\Http\Controllers\Api\Builder\UnitController;
use App\Http\Controllers\Api\Builder\UnitGarageController;
use App\Http\Controllers\Api\Public\BrokerAccessRequestController as PublicBrokerAccessRequestController;
use App\Http\Controllers\Api\Public\BrokerAccountController as PublicBrokerAccountController;
use App\Http\Controllers\Api\Public\BrokerEmailConfirmationController;
use App\Http\Controllers\Api\Public\BuilderController as PublicBuilderController;
use App\Http\Controllers\Api\Public\BuildingController as PublicBuildingController;
use App\Http\Controllers\Api\Public\BuildingMediaController as PublicBuildingMediaController;
use App\Http\Controllers\Api\Public\PublicSeoController;
use App\Http\Controllers\Api\Public\WhatsAppWebhookController;
use App\Http\Controllers\Api\Public\ZapSignWebhookController;
use Illuminate\Support\Facades\Route;

Route::post('/webhooks/zapsign', [ZapSignWebhookController::class, 'handle']);

Route::get('/health', HealthController::class);

Route::prefix('public')->group(function () {
    Route::get('/buildings', [PublicBuildingController::class, 'index']);
    Route::get('/buildings/{building:slug}', [PublicBuildingController::class, 'show']);
    Route::get('/builders', [PublicBuilderController::class, 'index']);
    Route::get('/builders/{slug}', [PublicBuilderController::class, 'show']);
    Route::get('/buildings/{building:slug}/media', [PublicBuildingMediaController::class, 'index']);
    Route::get('/buildings/{building:slug}/media/{media}/file', [PublicBuildingMediaController::class, 'file']);
    Route::post('/buildings/{building:slug}/access-requests', [PublicBrokerAccessRequestController::class, 'store'])
        ->middleware('throttle:10,1');
    Route::post('/buildings/{building:slug}/broker-account', [PublicBrokerAccountController::class, 'store'])
        ->middleware('throttle:10,1');
    Route::get('/sitemap.xml', [PublicSeoController::class, 'sitemap']);
    Route::get('/robots.txt', [PublicSeoController::class, 'robots']);
    Route::get('/whatsapp/webhook', [WhatsAppWebhookController::class, 'verify']);
    Route::post('/whatsapp/webhook', [WhatsAppWebhookController::class, 'handle']);
});

Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
    Route::get('/broker-email/confirm', [BrokerEmailConfirmationController::class, 'confirm'])
        ->name('broker.email.confirm');
    Route::post('/impersonate/exchange', [AuthController::class, 'exchangeImpersonation']);
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/handoff', [AuthController::class, 'handoff']);
    });
    Route::post('/handoff/exchange', [AuthController::class, 'exchangeHandoff']);
});

Route::prefix('broker/invites')->group(function () {
    Route::get('/preview', [BrokerBrokerInviteController::class, 'preview']);
    Route::post('/accept', [BrokerBrokerInviteController::class, 'accept']);
});

Route::prefix('broker/join')->group(function () {
    Route::get('/preview', [BrokerJoinController::class, 'preview']);
    Route::post('/register', [BrokerJoinController::class, 'register']);
    Route::post('/resend-individual-invite', [BrokerJoinController::class, 'resendIndividualInvite']);
});

Route::prefix('builder/setup')->group(function () {
    Route::get('/preview', [TenantAdminSetupController::class, 'preview']);
    Route::post('/accept', [TenantAdminSetupController::class, 'accept']);
});

Route::middleware(['auth:sanctum', 'tenant.from.user', 'tenant.ensure', 'permissions.team', 'builder'])->prefix('builder')->group(function () {
    Route::get('/notes', [TenantNoteController::class, 'index']);

    Route::get('/activity/members', [BuilderActivityController::class, 'members']);
    Route::get('/activity', [BuilderActivityController::class, 'index']);
    Route::get('/cep/{cep}', [CepController::class, 'show']);
    Route::get('/amenities', [BuilderAmenityController::class, 'index']);
    Route::get('/incc-indices', [BuilderInccIndexController::class, 'index']);
    Route::apiResource('dations', DationController::class);
    Route::post('/dations/{dation}/publish', [DationController::class, 'publish']);
    Route::post('/dations/{dation}/unpublish', [DationController::class, 'unpublish']);
    Route::post('/dations/{dation}/media', [DationMediaController::class, 'store']);
    Route::patch('/dations/{dation}/media/order', [DationMediaController::class, 'order']);
    Route::delete('/dations/{dation}/media/{media}', [DationMediaController::class, 'destroy']);
    Route::get('/dations/{dation}/media/{media}/file', [DationMediaController::class, 'file']);
    Route::apiResource('buildings', BuildingController::class);
    Route::put('/buildings/{building}/structure', [BuildingStructureController::class, 'update']);
    Route::get('/buildings/{building}/lots', [SubdivisionStructureController::class, 'show']);
    Route::put('/buildings/{building}/lots', [SubdivisionStructureController::class, 'update']);
    Route::get('/buildings/{building}/house', [HouseStructureController::class, 'show']);
    Route::put('/buildings/{building}/house', [HouseStructureController::class, 'update']);
    Route::get('/buildings/{building}/townhouses', [HouseAndLotStructureController::class, 'showTownhouses']);
    Route::put('/buildings/{building}/townhouses', [HouseAndLotStructureController::class, 'updateTownhouses']);
    Route::get('/buildings/{building}/houses', [HouseAndLotStructureController::class, 'show']);
    Route::put('/buildings/{building}/houses', [HouseAndLotStructureController::class, 'update']);
    Route::put('/buildings/{building}/unit-grid', [BuildingUnitGridController::class, 'update']);
    Route::post('/buildings/{building}/generate-description', [BuildingDescriptionController::class, 'store']);
    Route::apiResource('buildings.towers', TowerController::class);
    Route::apiResource('buildings.units', UnitController::class);
    Route::put('/units/{unit}/garage', [UnitGarageController::class, 'update']);
    Route::get('/buildings/{building}/media', [BuilderBuildingMediaController::class, 'index']);
    Route::post('/buildings/{building}/media', [BuilderBuildingMediaController::class, 'store']);
    Route::patch('/buildings/{building}/media/{media}', [BuilderBuildingMediaController::class, 'update']);
    Route::delete('/buildings/{building}/media/{media}', [BuilderBuildingMediaController::class, 'destroy']);
    Route::get('/buildings/{building}/media/{media}/file', [BuilderBuildingMediaController::class, 'file']);

    Route::get('/invites', [BuilderBrokerInviteController::class, 'index']);
    Route::post('/invites', [BuilderBrokerInviteController::class, 'store']);
    Route::post('/invites/{invite}/resend', [BuilderBrokerInviteController::class, 'resend']);
    Route::post('/invites/{invite}/revoke', [BuilderBrokerInviteController::class, 'revoke']);
    Route::post('/invites/{invite}/reactivate', [BuilderBrokerInviteController::class, 'reactivate']);
    Route::delete('/invites/{invite}', [BuilderBrokerInviteController::class, 'destroy']);

    Route::get('/invite-link', [TenantBrokerInviteLinkController::class, 'show']);
    Route::post('/invite-link/regenerate', [TenantBrokerInviteLinkController::class, 'regenerate']);
    Route::get('/pending-brokers', [TenantBrokerInviteLinkController::class, 'pendingBrokers']);
    Route::post('/pending-brokers/{brokerTenant}/approve', [TenantBrokerInviteLinkController::class, 'approve']);
    Route::post('/pending-brokers/{brokerTenant}/reject', [TenantBrokerInviteLinkController::class, 'reject']);
    Route::post('/building-requests/{brokerBuildingRequest}/approve', [BuilderBuildingRequestController::class, 'approve']);
    Route::post('/building-requests/{brokerBuildingRequest}/reject', [BuilderBuildingRequestController::class, 'reject']);

    Route::get('/brokers', [BuilderBrokerController::class, 'index']);
    Route::get('/brokers/{broker}/buildings', [BuilderBrokerController::class, 'buildings']);
    Route::post('/brokers/{broker}/deactivate', [BuilderBrokerController::class, 'deactivate']);
    Route::post('/brokers/{broker}/reactivate', [BuilderBrokerController::class, 'reactivate']);
    Route::delete('/brokers/{broker}', [BuilderBrokerController::class, 'destroy']);
    Route::post('/brokers/{broker}/buildings', [BuildingAccessController::class, 'store']);
    Route::delete('/brokers/{broker}/buildings/{building}', [BuildingAccessController::class, 'destroy']);

    Route::get('/signature-settings', [SignatureSettingsController::class, 'show']);
    Route::put('/signature-settings', [SignatureSettingsController::class, 'update']);
    Route::apiResource('team', TeamMemberController::class)
        ->parameters(['team' => 'teamMember'])
        ->except(['show']);

    Route::get('/contract-variables', [ContractTemplateController::class, 'variables']);
    Route::apiResource('contract-templates', ContractTemplateController::class)
        ->parameters(['contract-templates' => 'contractTemplate'])
        ->except(['show']);

    Route::get('/reservations', [BuilderReservationController::class, 'index']);
    Route::get('/reservations/pending-replies-count', [BuilderReservationController::class, 'pendingRepliesCount']);
    Route::get('/reservations/pending-actions-count', [BuilderReservationController::class, 'pendingActionsCount']);
    Route::delete('/reservations/{reservation}', [BuilderReservationController::class, 'destroy']);
    Route::get('/reservations/{reservation}/timeline', [BuilderReservationTimelineController::class, 'show']);
    Route::match(['patch', 'post'], '/reservations/{reservation}/proposal/decision', [BuilderReservationProposalController::class, 'decide']);
    Route::post('/reservations/{reservation}/proposal/signature-links', [BuilderReservationProposalController::class, 'resendSignatureLinks']);
    Route::patch('/reservations/{reservation}/proposal/extend', [BuilderReservationProposalController::class, 'extend']);
    Route::get('/reservations/{reservation}/proposal/templates', [ProposalIssueController::class, 'templates']);
    Route::get('/reservations/{reservation}/proposal/preview', [ProposalIssueController::class, 'preview']);
    Route::post('/reservations/{reservation}/proposal/issue', [ProposalIssueController::class, 'store']);
    Route::patch('/reservations/{reservation}/deposit-proof/approve', [BuilderReservationDepositController::class, 'approve']);
    Route::patch('/reservations/{reservation}/hold/extend', [BuilderReservationHoldController::class, 'extend']);
    Route::post('/reservations/{reservation}/hold/drop', [BuilderReservationHoldController::class, 'drop']);
    Route::patch('/reservations/{reservation}/kanban', [BuilderReservationKanbanController::class, 'update']);
    Route::get('/reservations/{reservation}/contract/review', [ContractIssueController::class, 'review']);
    Route::patch('/reservations/{reservation}/contract/review', [ContractIssueController::class, 'updateReview']);
    Route::post('/reservations/{reservation}/contract/accept', [ContractIssueController::class, 'accept']);
    Route::get('/reservations/{reservation}/contract/templates', [ContractIssueController::class, 'templates']);
    Route::get('/reservations/{reservation}/contract/preview', [ContractIssueController::class, 'preview']);
    Route::post('/reservations/{reservation}/contract/issue', [ContractIssueController::class, 'store']);
    Route::post('/reservations/{reservation}/contract/signature-links', [ContractIssueController::class, 'resendSignatureLinks']);
    Route::post('/reservations/{reservation}/contract/signed', [BuilderReservationContractSignedController::class, 'store']);
    Route::get('/reservations/{reservation}/contract/witness-candidates', [BuilderReservationWitnessController::class, 'candidates']);
    Route::put('/reservations/{reservation}/contract/witnesses', [BuilderReservationWitnessController::class, 'store']);
    Route::post('/reservations/{reservation}/contract/witnesses/{slot}/sign', [BuilderReservationWitnessController::class, 'sign'])
        ->whereNumber('slot');
    Route::patch('/reservations/{reservation}/contract/validate', [BuilderReservationContractValidateController::class, 'update']);
    Route::get('/reservations/{reservation}/attachments/{attachment}/file', [BuilderReservationAttachmentController::class, 'file']);
    Route::get('/reservations/{reservation}/messages', [BuilderReservationMessageController::class, 'index']);
    Route::post('/reservations/{reservation}/messages', [BuilderReservationMessageController::class, 'store']);
});

Route::middleware(['auth:sanctum', 'tenant.ensure.none', 'broker'])->prefix('broker')->group(function () {
    Route::get('/profile', [BrokerProfileController::class, 'show']);
    Route::post('/buildings/{building:slug}/access-requests', [BrokerBuildingRequestController::class, 'store']);
    Route::get('/activity', [BrokerActivityController::class, 'index']);

    Route::middleware('broker.active')->group(function () {
        Route::get('/buyers', [BrokerBuyerLookupController::class, 'show']);
        Route::get('/clients', [BrokerClientController::class, 'index']);
        Route::post('/clients', [BrokerClientController::class, 'store']);
        Route::get('/units', [BrokerUnitController::class, 'index']);
        Route::get('/buildings/{building}/map', [BrokerBuildingMapController::class, 'show']);
        Route::get('/buildings/{building}/media', [BrokerBuildingMediaController::class, 'index']);
        Route::get('/buildings/{building}/media/{media}/file', [BrokerBuildingMediaController::class, 'file']);
        Route::get('/reservations', [ReservationController::class, 'index']);
        Route::get('/reservations/pending-replies-count', [ReservationController::class, 'pendingRepliesCount']);
        Route::get('/reservations/pending-actions-count', [ReservationController::class, 'pendingActionsCount']);
        Route::post('/reservations/pre-hold', [ReservationController::class, 'preHold']);
        Route::post('/reservations/draft', [ReservationController::class, 'draft']);
        Route::patch('/reservations/{reservation}/pre-hold', [ReservationController::class, 'updatePreHold']);
        Route::post('/reservations', [ReservationController::class, 'store']);
        Route::patch('/reservations/{reservation}/confirm', [ReservationController::class, 'confirm']);
        Route::get('/reservations/{reservation}/proposal/templates', [BrokerReservationProposalTemplateController::class, 'index']);
        Route::post('/reservations/{reservation}/proposal', [BrokerReservationProposalController::class, 'store']);
        Route::post('/reservations/{reservation}/proposal/signature-links', [BrokerReservationProposalController::class, 'resendSignatureLinks']);
        Route::post('/reservations/{reservation}/proposal/signed', [BrokerReservationProposalController::class, 'returnSigned']);
        Route::post('/reservations/{reservation}/deposit-proof', [BrokerReservationDepositController::class, 'store']);
        Route::post('/reservations/{reservation}/contract-data', [BrokerReservationContractDataController::class, 'store']);
        Route::post('/reservations/{reservation}/contract/signature-links', [BrokerReservationContractDataController::class, 'resendSignatureLinks']);
        Route::post('/reservations/{reservation}/contract/gov', [BrokerReservationContractSignedController::class, 'gov']);
        Route::post('/reservations/{reservation}/contract/signed', [BrokerReservationContractSignedController::class, 'store']);
        Route::post('/reservations/{reservation}/attachments', [BrokerReservationAttachmentController::class, 'store']);
        Route::get('/reservations/{reservation}/attachments/{attachment}/file', [BrokerReservationAttachmentController::class, 'file']);
        Route::delete('/reservations/{reservation}/pre-hold', [ReservationController::class, 'releasePreHold']);
        Route::delete('/reservations/{reservation}', [ReservationController::class, 'destroy']);
        Route::get('/reservations/{reservation}/timeline', [BrokerReservationTimelineController::class, 'show']);
        Route::patch('/reservations/{reservation}/kanban', [BrokerReservationKanbanController::class, 'update']);
        Route::get('/reservations/{reservation}/messages', [BrokerReservationMessageController::class, 'index']);
        Route::post('/reservations/{reservation}/messages', [BrokerReservationMessageController::class, 'store']);
    });
});

Route::middleware(['auth:sanctum', 'tenant.ensure.none', 'admin'])->prefix('admin')->group(function () {
    Route::get('activity/export', [AdminActivityController::class, 'export']);
    Route::get('activity', [AdminActivityController::class, 'index']);
    Route::get('tenants/{tenant}/users', [AdminTenantController::class, 'users']);
    Route::post('tenants/{tenant}/impersonate', [AdminTenantController::class, 'impersonate']);
    Route::apiResource('tenants', AdminTenantController::class)->except(['destroy']);
    Route::get('incc-indices/hint', [AdminInccIndexController::class, 'hint']);
    Route::get('incc-indices', [AdminInccIndexController::class, 'index']);
    Route::post('incc-indices', [AdminInccIndexController::class, 'store']);
    Route::patch('incc-indices/{inccIndex}', [AdminInccIndexController::class, 'update']);
    Route::get('amenities', [AdminAmenityController::class, 'index']);
    Route::post('amenities', [AdminAmenityController::class, 'store']);
    Route::patch('amenities/{amenity}', [AdminAmenityController::class, 'update']);
});
