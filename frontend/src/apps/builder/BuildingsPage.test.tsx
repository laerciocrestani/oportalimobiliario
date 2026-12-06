import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BuildingsPage } from '@/apps/builder/BuildingsPage'
import * as api from '@/lib/api'

const verticalBuilding: api.Building = {
  id: 'b-1',
  slug: 'residencial-aurora',
  name: 'Residencial Aurora',
  form: 'vertical',
  category: 'mixed',
  description: null,
  street: 'Rua das Flores',
  number: '120',
  neighborhood: 'Centro',
  city: 'São Paulo',
  state: 'SP',
  published: true,
  wizard_completed_at: '2026-12-01T10:00:00Z',
  seo_title: null,
  seo_description: null,
  price_mode: 'incc',
  units_summary: { total: 2, available: 1, pre_reserved: 0, reserved: 0, sold: 1, unavailable: 0 },
  list_card: {
    towers_count: 2,
    blocks_count: 0,
    floors_above: { min: 8, max: 12 },
    basements: { min: 2, max: 2 },
    price_min: '100000.00',
    price_max: '443000.00',
  },
}

function fact(label: string): HTMLElement {
  return screen.getByText(label).nextElementSibling as HTMLElement
}

describe('BuildingsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api, 'fetchMe').mockResolvedValue({
      id: 1,
      name: 'Gestor',
      email: 'gestor@test.com',
      role: 'builder',
      tenant_id: 1,
      permissions: ['buildings.view', 'buildings.manage'],
    })
  })

  it('renders building cards with units summary', async () => {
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
          total: 4,
          available: 2,
          pre_reserved: 0,
          reserved: 1,
          sold: 1,
          unavailable: 0,
        },
      },
    ])

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Residencial Aurora')).toBeInTheDocument()
      expect(screen.getByText('4 unidades no total')).toBeInTheDocument()
      expect(screen.getByText(/2 disponível/)).toBeInTheDocument()
    })
  })

  it('shows the building facts on a vertical card', async () => {
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([
      {
        ...verticalBuilding,
        units_summary: { total: 6, available: 2, pre_reserved: 1, reserved: 1, sold: 1, unavailable: 1 },
      },
    ])

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('link', { name: 'Residencial Aurora' })).toHaveAttribute('href', '/buildings/b-1')
    expect(screen.getByText('Edifício')).toBeInTheDocument()
    expect(screen.getByText('Misto')).toBeInTheDocument()
    expect(screen.getByText('INCC')).toBeInTheDocument()
    expect(screen.getByText('Rua das Flores, 120 · Centro · São Paulo / SP')).toBeInTheDocument()
    expect(fact('Torres')).toHaveTextContent('2')
    expect(fact('Pavimentos')).toHaveTextContent('8 a 12')
    expect(fact('Subsolos')).toHaveTextContent('2')
    expect(fact('Faixa de valor')).toHaveTextContent(/R\$\s100\.000 a R\$\s443\.000/)
    expect(screen.getByText('1 reservado')).toBeInTheDocument()
    expect(screen.getByText('1 vendido')).toBeInTheDocument()
    expect(screen.getByText('1 indisponível')).toBeInTheDocument()
  })

  it('shows blocks instead of floors on a subdivision card', async () => {
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([
      {
        ...verticalBuilding,
        form: 'subdivision',
        price_mode: 'fixed',
        list_card: {
          towers_count: 0,
          blocks_count: 3,
          floors_above: null,
          basements: null,
          price_min: null,
          price_max: null,
        },
      },
    ])

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Loteamento')).toBeInTheDocument()
    expect(screen.getByText('Valor fixo')).toBeInTheDocument()
    expect(fact('Quadras')).toHaveTextContent('3')
    expect(fact('Faixa de valor')).toHaveTextContent('Sem preço')
    expect(screen.queryByText('Pavimentos')).not.toBeInTheDocument()
  })

  it('opens the floor status dialog without leaving the list', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([verticalBuilding])
    const getBuilding = vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...verticalBuilding,
      towers: [
        {
          id: 't-1',
          name: 'Torre A',
          sort_order: 0,
          floors: [
            { id: 'f-0', tower_id: 't-1', number: 0, kind: 'hall' },
            { id: 'f-2', tower_id: 't-1', number: 2, kind: 'residential' },
          ],
          units: [
            { id: 'u-1', code: '201', floor: 2, area_m2: null, price: null, status: 'sold' },
            { id: 'u-2', code: '202', floor: 2, area_m2: null, price: null, status: 'available' },
            { id: 'u-3', code: '501', floor: 5, area_m2: null, price: null, status: 'reserved' },
          ],
        },
        { id: 't-2', name: 'Torre B', sort_order: 1, floors: [], units: [] },
      ],
    })

    render(
      <MemoryRouter initialEntries={['/buildings']}>
        <Routes>
          <Route path="/buildings" element={<BuildingsPage />} />
          <Route path="/buildings/:id" element={<p>Detalhe aberto</p>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Detalhes de Residencial Aurora' }))

    const dialog = await screen.findByRole('dialog')
    expect(getBuilding).toHaveBeenCalledWith('b-1')
    expect(await within(dialog).findByText('Torre A')).toBeInTheDocument()
    const row = within(dialog).getByText('2º pavimento').closest('tr')
    expect(row).not.toBeNull()
    expect(within(row as HTMLElement).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      '2º pavimentoResidencial',
      '2',
      '1',
      '—',
      '—',
      '1',
      '—',
    ])
    const unlistedFloor = within(dialog).getByText('5º pavimento').closest('tr') as HTMLElement
    expect(within(unlistedFloor).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      '5º pavimento',
      '1',
      '—',
      '—',
      '1',
      '—',
      '—',
    ])
    expect(within(dialog).getByText('Torre B')).toBeInTheDocument()
    expect(within(dialog).getByText('Nenhum pavimento cadastrado.')).toBeInTheDocument()
    expect(screen.queryByText('Detalhe aberto')).not.toBeInTheDocument()
  })

  it('switches to the dark row and keeps one building per line', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([verticalBuilding])

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('radio', { name: 'Painel escuro' }))

    expect(screen.getByRole('radio', { name: 'Painel escuro' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('2 torres')).toBeInTheDocument()
    expect(screen.getByText('8 a 12 pavimentos')).toBeInTheDocument()
    expect(screen.getByText('2 subsolos')).toBeInTheDocument()
    expect(screen.getByText('Correção pelo INCC')).toBeInTheDocument()
    expect(screen.getByText('1 de 2 disponível')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver unidades de Residencial Aurora' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Detalhes de Residencial Aurora' })).not.toBeInTheDocument()
  })

  it('sends the header plus button to the create wizard', async () => {
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([])
    vi.spyOn(api.builderApi, 'createBuilding')

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    const createLink = await screen.findByRole('link', { name: 'Novo empreendimento' })
    expect(createLink).toHaveAttribute('href', '/buildings/new')
    expect(screen.queryByPlaceholderText('Nome do novo empreendimento')).not.toBeInTheDocument()
    expect(api.builderApi.createBuilding).not.toHaveBeenCalled()
  })

  it('hides the create button without buildings.manage', async () => {
    vi.spyOn(api, 'fetchMe').mockResolvedValue({
      id: 2,
      name: 'Comercial',
      email: 'comercial@test.com',
      role: 'builder',
      tenant_id: 1,
      permissions: ['buildings.view'],
    })
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([])

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    await screen.findByText('Nenhum empreendimento cadastrado.')
    expect(screen.queryByRole('link', { name: 'Novo empreendimento' })).not.toBeInTheDocument()
  })
})
