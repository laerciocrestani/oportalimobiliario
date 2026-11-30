<?php

namespace App\Support;

use App\Enums\ReservationStatus;
use App\Models\FloorGarageStock;
use App\Models\Unit;
use App\Models\UnitGarageAssignment;
use App\Services\ReservationGarageService;

/**
 * @see REQ-WIZ-009
 * @see REQ-WIZ-011
 * @see REQ-WIZ-016
 * @see REQ-PAV-010
 * @see REQ-PAV-011
 */
class BrokerUnitSerializer
{
    /**
     * @return array<string, mixed>
     */
    public static function serialize(Unit $unit, int $brokerId): array
    {
        AmenityPresentation::decorateUnit($unit, $unit->building);
        UnitLotSheet::expose($unit);

        $unit->loadMissing(['floorRecord.stockLinks', 'garageAssignments.garageUnit']);

        $stockFloorIds = [];

        if ($unit->floorRecord !== null) {
            $stockFloorIds = $unit->floorRecord->stockLinks
                ->map(fn (FloorGarageStock $stock): string => (string) $stock->garage_floor_id)
                ->sort()
                ->values()
                ->all();
            $unit->floorRecord->unsetRelation('stockLinks');
        }

        $payload = $unit->toArray();
        $reservation = $unit->relationLoaded('reservation') ? $unit->reservation : null;

        unset($payload['reservation'], $payload['garage_assignments']);

        $payload['floor_kind'] = $unit->floorRecord?->kind?->value;
        $payload['floor_not_sellable'] = (bool) ($unit->floorRecord?->not_sellable);
        $payload['not_sellable'] = ! $unit->isForSale();
        $payload['is_garage'] = $unit->isGarage();
        $payload['no_garage'] = (bool) $unit->no_garage;
        $payload['garage_floor_id'] = $unit->garage_floor_id;
        $payload['garage_stock_floor_ids'] = $stockFloorIds;
        $payload['assigned_garage_units'] = $unit->garageAssignments
            ->map(fn (UnitGarageAssignment $assignment): array => [
                'id' => (string) $assignment->garage_unit_id,
                'code' => $assignment->garageUnit?->code,
            ])
            ->filter(fn (array $spot): bool => is_string($spot['code']) && $spot['code'] !== '')
            ->sortBy('code')
            ->values()
            ->all();

        if ($reservation === null) {
            return $payload;
        }

        $isOwner = (int) $reservation->broker_id === $brokerId;
        $isPreReservedFlow = in_array($reservation->status, [
            ReservationStatus::PreHold,
            ReservationStatus::ProposalDraft,
            ReservationStatus::ProposalPending,
            ReservationStatus::ProposalReturned,
        ], true);

        if ($isPreReservedFlow) {
            $expiresAt = $reservation->isProposalDraft()
                ? $reservation->draft_expires_at
                : $reservation->expires_at;

            $payload['pre_hold'] = [
                'reservation_id' => $reservation->id,
                'expires_at' => $expiresAt?->toIso8601String(),
                'held_by_me' => $isOwner,
            ];

            if ($isOwner) {
                $payload['reservation'] = [
                    'id' => $reservation->id,
                    'unit_id' => $reservation->unit_id,
                    'broker_id' => $reservation->broker_id,
                    'client_id' => $reservation->client_id,
                    'status' => $reservation->status->value,
                    'expires_at' => $expiresAt?->toIso8601String(),
                    'client' => $reservation->client,
                    'garage_units' => ReservationGarageService::serializeGarageUnits($reservation),
                ];
            }

            return $payload;
        }

        if ($reservation->isDepositPending() && $isOwner) {
            $payload['reservation'] = $reservation->toArray();
        }

        return $payload;
    }
}
