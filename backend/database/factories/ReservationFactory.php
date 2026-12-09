<?php

namespace Database\Factories;

use App\Enums\ReservationStatus;
use App\Models\BrokerClient;
use App\Models\Reservation;
use App\Models\Tenant;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Reservation>
 */
class ReservationFactory extends Factory
{
    protected $model = Reservation::class;

    public function definition(): array
    {
        $broker = User::factory()->broker();

        return [
            'tenant_id' => Tenant::factory(),
            'unit_id' => Unit::factory()->reserved(),
            'broker_id' => $broker,
            'client_id' => BrokerClient::factory()->for($broker, 'broker'),
            'status' => ReservationStatus::DepositPending,
            'expires_at' => now()->addHours(48),
        ];
    }

    public function expired(): static
    {
        return $this->state(fn () => ['expires_at' => now()->subHour()]);
    }

    public function preHold(): static
    {
        return $this->state(fn () => [
            'client_id' => null,
            'status' => ReservationStatus::PreHold,
            'expires_at' => now()->addMinutes(10),
        ]);
    }

    public function proposalPending(): static
    {
        return $this->state(fn () => [
            'client_id' => null,
            'status' => ReservationStatus::ProposalPending,
            'expires_at' => null,
        ]);
    }

    public function depositProofPending(): static
    {
        return $this->state(fn () => [
            'status' => ReservationStatus::DepositProofPending,
            'expires_at' => now()->addHours(48),
        ]);
    }

    public function contractDataPending(): static
    {
        return $this->state(fn () => [
            'status' => ReservationStatus::ContractDataPending,
            'expires_at' => now()->addHours(48),
        ]);
    }

    public function contractIssued(): static
    {
        return $this->state(fn () => [
            'status' => ReservationStatus::ContractIssued,
            'expires_at' => null,
        ]);
    }

    public function contractUploaded(): static
    {
        return $this->state(fn () => [
            'status' => ReservationStatus::ContractUploaded,
            'expires_at' => null,
        ]);
    }

    public function contractBuilderSigned(): static
    {
        return $this->state(fn () => [
            'status' => ReservationStatus::ContractBuilderSigned,
            'expires_at' => null,
        ]);
    }
}
