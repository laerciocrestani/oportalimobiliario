import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReservationKanbanBoard } from '@/components/reservations/ReservationKanbanBoard'
import type { BuilderReservationListItem } from '@/lib/api'

const reservation: BuilderReservationListItem = {
  id: 1,
  status: 'proposal_pending',
  created_at: '2026-06-12T10:00:00.000000Z',
  expires_at: '2026-06-14T10:00:00.000000Z',
  messages_count: 2,
  needs_reply: true,
  needs_proposal_decision: true,
  needs_deposit_proof_approval: false,
  needs_witness_signature: false,
  needs_sold_validation: false,
  needs_action: true,
  pending_action: 'proposal_decision',
  deposit_overdue: false,
  kanban_column: 'proposal_review',
  allowed_kanban_moves: ['cancelled', 'proposal_formalization'],
  situation: {
    previous: { key: 'proposal_submitted', label: 'Proposta', occurred_at: null },
    current: {
      key: 'proposal_decision',
      label: 'Decisão do gestor',
      status: 'current',
      waiting_on: 'builder',
      occurred_at: null,
    },
    next: { key: 'deposit_window', label: 'Aguardando sinal (48h)', occurred_at: null },
  },
  client: { id: 1, name: 'João Silva' },
  broker: { id: 2, name: 'Corretor Alpha' },
  unit: {
    id: '10',
    code: '1201',
    price: '850000.00',
    building: { id: '3', name: 'Residencial Aurora' },
  },
}

const preReservation: BuilderReservationListItem = {
  ...reservation,
  status: 'pre_hold',
  created_at: '2026-09-18T10:00:00.000Z',
  expires_at: '2026-09-20T10:00:00.000Z',
  needs_action: false,
  pending_action: null,
  needs_proposal_decision: false,
  kanban_column: 'pre_reservation',
  allowed_kanban_moves: ['cancelled'],
  situation: {
    previous: { key: 'pre_hold_created', label: 'Pré-reserva', occurred_at: '2026-09-18T10:00:00.000Z' },
    current: {
      key: 'dialogue',
      label: 'Diálogo',
      status: 'current',
      waiting_on: 'broker',
      occurred_at: null,
    },
    next: { key: 'proposal_submitted', label: 'Proposta', occurred_at: null },
  },
}

describe('ReservationKanbanBoard', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('places the card in the matching column and opens on click', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()

    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[reservation]}
        cancellingId={null}
        canCancel
        onOpen={onOpen}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Proposta em análise' })).toBeInTheDocument()
    expect(screen.getAllByText('Nenhuma reserva aqui')).toHaveLength(5)
    expect(screen.getByRole('region', { name: 'Proposta em análise' }).querySelector('svg')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Proposta em análise' })).toContainElement(
      screen.getByRole('button', { name: 'Abrir andamento de João Silva' }),
    )
    expect(screen.getByText('João Silva')).toBeInTheDocument()
    expect(screen.getByText('Residencial Aurora')).toBeInTheDocument()
    expect(screen.getByText('1201')).toBeInTheDocument()
    expect(screen.getAllByText('R$ 850.000,00')).toHaveLength(2)
    expect(screen.queryByText('Imóvel')).not.toBeInTheDocument()
    expect(screen.getByText('É necessário responder a proposta do cliente.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aguardando você' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Responder' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Abrir andamento de João Silva' }))

    expect(onOpen).toHaveBeenCalledWith(1)
    expect(screen.queryByLabelText(/Prazo da pré-reserva/)).not.toBeInTheDocument()
  })

  it('shows the signature count on cards waiting for signatures', () => {
    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[{
          ...reservation,
          status: 'proposal_signing',
          kanban_column: 'proposal_formalization',
          signature_progress: { signed: 1, total: 3 },
        }]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    const footer = screen.getByText('Assinaturas: 1/3')
    expect(footer).toHaveClass('text-orange-500')
  })

  it('shows a complete signature count in green', () => {
    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[{
          ...reservation,
          status: 'proposal_signing',
          kanban_column: 'proposal_formalization',
          signature_progress: { signed: 3, total: 3 },
        }]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.getByText('Assinaturas: 3/3')).toHaveClass('text-green-600')
  })

  it('shows the signature count on contract signature cards', () => {
    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[{
          ...reservation,
          status: 'contract_signing',
          kanban_column: 'contract',
          signature_progress: { signed: 1, total: 4 },
        }]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.getByText('Assinaturas: 1/4')).toHaveClass('text-orange-500')
    expect(screen.getByRole('region', { name: 'Contrato (assinaturas)' })).toContainElement(
      screen.getByText('Assinaturas: 1/4'),
    )
  })

  it('hides the drag handle when the reservation cannot move', () => {
    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[{ ...reservation, kanban_column: 'sold', allowed_kanban_moves: [], status: 'sold' }]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Mover João Silva' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Vendida' })).toContainElement(
      screen.getByRole('button', { name: 'Abrir andamento de João Silva' }),
    )
    expect(screen.queryByLabelText(/Prazo da pré-reserva/)).not.toBeInTheDocument()
  })

  it('does not render the pre-reservation column', () => {
    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[preReservation]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.queryByRole('region', { name: 'Pré-reserva/Diálogo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir andamento de João Silva' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Proposta em análise' })).toBeInTheDocument()
  })

  it('shows aligned unit and garage rows with prices and total under the client name', () => {
    render(
      <ReservationKanbanBoard
        profile="broker"
        reservations={[
          {
            ...reservation,
            needs_action: false,
            pending_action: null,
            needs_proposal_decision: false,
            garage_units: [
              {
                id: '30',
                code: 'S1-01',
                price: '45000.00',
                status: 'pre_reserved',
                floor_kind: 'garage',
              },
            ],
          },
        ]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.getByText('Residencial Aurora')).toHaveClass('font-medium')
    expect(screen.getByText('1201')).toBeInTheDocument()
    expect(screen.getByText('S1-01')).toBeInTheDocument()
    expect(screen.getByText('R$ 45.000,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 895.000,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 850.000,00')).toBeInTheDocument()
  })

  it('keeps Responder only on pre-reservation and shows waiting queue on later columns', () => {
    const { rerender } = render(
      <ReservationKanbanBoard
        profile="broker"
        reservations={[
          {
            ...preReservation,
            needs_action: true,
            pending_action: 'reply',
            situation: {
              ...preReservation.situation,
              current: {
                ...preReservation.situation.current,
                waiting_on: 'broker',
              },
            },
          },
        ]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Responder' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Pré-reserva/Diálogo' })).not.toBeInTheDocument()

    rerender(
      <ReservationKanbanBoard
        profile="broker"
        reservations={[
          {
            ...reservation,
            needs_action: false,
            pending_action: null,
            kanban_column: 'proposal_review',
            situation: {
              ...reservation.situation,
              current: {
                ...reservation.situation.current,
                waiting_on: 'builder',
              },
            },
          },
        ]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Responder' })).not.toBeInTheDocument()
    expect(screen.queryByText('Aguardando construtora')).not.toBeInTheDocument()
    expect(screen.getByText('A construtora está analisando a proposta.')).toBeInTheDocument()
    expect(
      screen.queryByText('Abra o andamento da reserva e conclua a etapa atual para avançar.'),
    ).not.toBeInTheDocument()
  })

  it('shows unread badge and keeps queue hint for broker on proposal review even with reply pending_action', () => {
    render(
      <ReservationKanbanBoard
        profile="broker"
        reservations={[
          {
            ...reservation,
            unread_messages_count: 2,
            needs_action: true,
            pending_action: 'reply',
            needs_proposal_decision: false,
          },
        ]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.getByLabelText('2 mensagens não lidas')).toHaveTextContent('2')
    expect(screen.queryByText('Aguardando construtora')).not.toBeInTheDocument()
    expect(screen.getByText('A construtora está analisando a proposta.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Responder' })).not.toBeInTheDocument()
  })

  it('hides unread badge when there are no unread messages', () => {
    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[{ ...reservation, unread_messages_count: 0, needs_reply: false }]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(screen.queryByLabelText(/mensagens não lidas/)).not.toBeInTheDocument()
  })

  it('shows the overdue deposit alert on docs and deposit cards', () => {
    render(
      <ReservationKanbanBoard
        profile="broker"
        reservations={[
          {
            ...reservation,
            status: 'deposit_pending',
            needs_action: true,
            pending_action: 'submit_deposit_proof',
            deposit_overdue: true,
            kanban_column: 'docs_deposit',
            situation: {
              ...reservation.situation,
              current: {
                ...reservation.situation.current,
                key: 'deposit_window',
                waiting_on: 'broker',
              },
            },
          },
        ]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(
      screen.getByText('Prazo de sinal vencido — envie o comprovante o quanto antes.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Anexar' })).toBeInTheDocument()
  })

  it('hides the overdue deposit alert outside docs and deposit', () => {
    render(
      <ReservationKanbanBoard
        profile="builder"
        reservations={[{ ...reservation, deposit_overdue: true }]}
        cancellingId={null}
        canCancel
        onOpen={() => {}}
        onCancel={() => {}}
        onMove={() => {}}
        onProcessRequired={() => {}}
      />,
    )

    expect(
      screen.queryByText('Prazo de sinal vencido — envie o comprovante o quanto antes.'),
    ).not.toBeInTheDocument()
  })
})
