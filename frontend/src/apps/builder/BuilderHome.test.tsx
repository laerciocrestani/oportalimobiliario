import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BuilderHome } from '@/apps/builder/BuilderHome'
import * as api from '@/lib/api'
import type { BuilderReservationListItem } from '@/lib/api'

const permissionsRef = vi.hoisted(() => ({
  current: [
    'buildings.view',
    'buildings.manage',
    'contracts.manage',
    'dations.manage',
    'invites.send',
    'access.manage',
    'team.manage',
    'reservations.cancel',
  ] as string[],
}))

vi.mock('@/apps/builder/hooks/use-builder-permissions', () => ({
  useBuilderPermissions: () => ({
    can: (permission: string) => permissionsRef.current.includes(permission),
    permissions: permissionsRef.current,
    loading: false,
    user: { name: 'Gestor', email: 'gestor@test.com' },
  }),
}))

vi.mock('@/apps/builder/components/BuilderDashboardShell', () => ({
  BuilderDashboardShell: ({
    title,
    actions,
    children,
  }: {
    title: string
    actions?: React.ReactNode
    children: React.ReactNode
  }) => (
    <div>
      <h1>{title}</h1>
      {actions}
      {children}
    </div>
  ),
}))

function reservation(overrides: Partial<BuilderReservationListItem> = {}): BuilderReservationListItem {
  return {
    id: 1,
    status: 'active',
    created_at: '2026-12-10T12:00:00.000Z',
    expires_at: '2026-12-12T12:00:00.000Z',
    messages_count: 0,
    needs_reply: false,
    needs_proposal_decision: true,
    needs_deposit_proof_approval: false,
    needs_witness_signature: false,
    needs_sold_validation: false,
    needs_action: true,
    pending_action: 'proposal_decision',
    deposit_overdue: false,
    kanban_column: 'proposal_review',
    allowed_kanban_moves: [],
    situation: {
      previous: null,
      current: {
        key: 'proposal_review',
        label: 'Proposta em análise',
        occurred_at: '2026-12-10T12:00:00.000Z',
        status: 'current',
        waiting_on: 'builder',
      },
      next: null,
    },
    client: null,
    broker: { id: 9, name: 'Marina' },
    unit: {
      id: 'u1',
      code: 'A-101',
      price: '450000',
      building: { id: '1', name: 'Residencial Aurora' },
    },
    ...overrides,
  }
}

describe('BuilderHome', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-21T15:00:00.000Z'))
    permissionsRef.current = [
      'buildings.view',
      'buildings.manage',
      'contracts.manage',
      'dations.manage',
      'invites.send',
      'access.manage',
      'team.manage',
      'reservations.cancel',
    ]

    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([
      {
        id: '1',
        slug: 'residencial-aurora',
        name: 'Residencial Aurora',
        description: null,
        city: 'São Paulo',
        state: 'SP',
        published: true,
        seo_title: null,
        seo_description: null,
        units_summary: {
          total: 10,
          available: 4,
          pre_reserved: 1,
          reserved: 2,
          sold: 3,
          unavailable: 0,
        },
        list_card: {
          towers_count: 2,
          blocks_count: 0,
          floors_above: null,
          basements: null,
          price_min: null,
          price_max: null,
        },
      },
    ])
    vi.spyOn(api.builderApi, 'listReservations').mockResolvedValue([
      reservation(),
      reservation({
        id: 2,
        kanban_column: 'contract',
        needs_action: true,
        needs_proposal_decision: false,
        pending_action: 'issue_contract',
        created_at: '2026-12-02T12:00:00.000Z',
        unit: {
          id: 'u2',
          code: 'A-102',
          price: '510000',
          building: { id: '1', name: 'Residencial Aurora' },
        },
      }),
      reservation({
        id: 3,
        kanban_column: 'sold',
        needs_action: false,
        needs_proposal_decision: false,
        pending_action: null,
        created_at: '2026-11-04T12:00:00.000Z',
        situation: {
          previous: null,
          current: {
            key: 'sold',
            label: 'Vendida',
            occurred_at: '2026-12-08T12:00:00.000Z',
            status: 'completed',
            waiting_on: null,
          },
          next: null,
        },
        unit: {
          id: 'u3',
          code: 'A-103',
          price: '480000',
          building: { id: '1', name: 'Residencial Aurora' },
        },
      }),
    ])
    vi.spyOn(api.builderApi, 'listDations').mockResolvedValue({
      data: [
        {
          id: 'd1',
          label: 'Terreno Centro',
          kind: 'land',
          price_brl: '200000',
          status: 'draft',
          city: 'Campinas',
          neighborhood: 'Centro',
          updated_at: '2026-12-01T12:00:00.000Z',
        },
        {
          id: 'd2',
          label: 'Casa publicada',
          kind: 'house',
          price_brl: '300000',
          status: 'published',
          city: 'Campinas',
          neighborhood: 'Cambuí',
          updated_at: '2026-12-03T12:00:00.000Z',
        },
      ],
      current_page: 1,
      last_page: 1,
      total: 2,
    })
    vi.spyOn(api.builderApi, 'listPendingBrokers').mockResolvedValue([
      {
        id: 4,
        building_request_id: 4,
        broker_id: 8,
        name: 'Paulo',
        email: 'paulo@demo.com',
        phone: null,
        requested_at: '2026-12-20T12:00:00.000Z',
        building_name: 'Residencial Aurora',
      },
    ])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('mostra o resumo do dia com pendências e as últimas movimentações', async () => {
    render(
      <MemoryRouter>
        <BuilderHome />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Visão geral', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Novo empreendimento' })).toHaveAttribute('href', '/buildings')
    expect(screen.getByRole('heading', { name: 'Olá, Gestor — resumo de hoje' })).toBeInTheDocument()

    const indicators = screen.getByRole('region', { name: 'Números principais' })

    await waitFor(() => {
      expect(within(indicators).getByText('4 unidades')).toBeInTheDocument()
    })

    expect(screen.getByText('1 empreendimento ativo')).toBeInTheDocument()
    expect(within(indicators).getByRole('heading', { name: 'Vendas do mês' })).toBeInTheDocument()
    expect(within(indicators).getByText('1 unidade')).toBeInTheDocument()
    expect(within(indicators).getByText('vendida em dezembro')).toBeInTheDocument()
    expect(within(indicators).getByText('40% livre')).toBeInTheDocument()
    expect(within(indicators).getByText('De 10 imóveis no total')).toBeInTheDocument()
    expect(within(indicators).getByText('2 reservas')).toBeInTheDocument()
    expect(within(indicators).getByText('1 aguardando gerar contrato')).toBeInTheDocument()
    expect(within(indicators).getByText('3 pendências')).toBeInTheDocument()
    expect(within(indicators).getByText('2 reservas e 1 corretor')).toBeInTheDocument()
    expect(screen.queryByText('R$ 14.820.000')).not.toBeInTheDocument()
    expect(screen.queryByText('+18,4%')).not.toBeInTheDocument()

    const attention = screen.getByRole('region', { name: 'Atenção imediata e ritmo de vendas' })
    expect(within(attention).getByRole('link', { name: /1 contrato/ })).toHaveAttribute('href', '/reservations')
    expect(within(attention).getByRole('link', { name: /1 dação em rascunho/ })).toHaveAttribute('href', '/dations')
    expect(within(attention).getByRole('link', { name: /1 novo corretor/ })).toHaveAttribute('href', '/invites')
    expect(within(attention).getByText('Dezembro teve o maior volume: 3 negócios.')).toBeInTheDocument()
    expect(within(attention).getByTitle('Dez: 1 vendidas')).toBeInTheDocument()
    expect(within(attention).getByTitle('Dez: 2 reservadas')).toBeInTheDocument()
    expect(within(attention).getByRole('link', { name: 'Ver histórico' })).toHaveAttribute('href', '/activity')

    const shortcuts = screen.getByRole('region', { name: 'Atalhos operacionais' })
    expect(within(shortcuts).getByText('Empreendimentos').closest('[data-slot="card"]')?.querySelector('svg')).toBeTruthy()
    expect(within(shortcuts).getByText('Contratos e dações').closest('[data-slot="card"]')?.querySelector('svg')).toBeTruthy()
    expect(within(shortcuts).getByText('Corretores e equipe').closest('[data-slot="card"]')?.querySelector('svg')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Abrir espelho' })).toHaveAttribute('href', '/buildings')
    expect(screen.getByRole('button', { name: 'Ver contratos' })).toHaveAttribute('href', '/contracts')
    expect(screen.getByRole('button', { name: 'Ver dações' })).toHaveAttribute('href', '/dations')
    expect(screen.getByRole('button', { name: 'Convidar corretor' })).toHaveAttribute('href', '/invites')
    expect(screen.getByRole('button', { name: 'Ver equipe' })).toHaveAttribute('href', '/team')
    expect(screen.queryByRole('button', { name: 'Exportar relatório' })).not.toBeInTheDocument()
    expect(screen.queryByText('Relatórios e Métricas Gerais')).not.toBeInTheDocument()
    expect(screen.queryByText('Ocupação por empreendimento')).not.toBeInTheDocument()

    const table = screen.getByRole('region', { name: 'Últimas movimentações' })
    expect(within(table).getByText('Residencial Aurora · A-101')).toBeInTheDocument()
    expect(within(table).getAllByText('Marina')).toHaveLength(3)
    expect(within(table).getByText('Proposta em análise')).toBeInTheDocument()
    expect(within(table).getByRole('link', { name: 'Ver todas as reservas' })).toHaveAttribute('href', '/reservations')
    expect(api.builderApi.listDations).toHaveBeenCalledWith({ page: 1, per_page: 100 })
    expect(api.builderApi.listPendingBrokers).toHaveBeenCalled()
  })

  it('esconde atalhos e estoque quando a permissão não cobre', async () => {
    permissionsRef.current = ['invites.send']
    vi.spyOn(api.builderApi, 'listReservations').mockRejectedValue(new Error('forbidden'))

    render(
      <MemoryRouter>
        <BuilderHome />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getAllByText('Sem acesso às reservas.').length).toBeGreaterThan(0)
    })

    expect(screen.queryByRole('button', { name: 'Novo empreendimento' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir espelho' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ver contratos' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Convidar corretor' })).toHaveAttribute('href', '/invites')
    expect(screen.queryByRole('button', { name: 'Ver equipe' })).not.toBeInTheDocument()
    expect(api.builderApi.listBuildings).not.toHaveBeenCalled()
    expect(api.builderApi.listDations).not.toHaveBeenCalled()
  })
})
