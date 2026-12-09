import { act, render, screen, waitFor, within } from '@testing-library/react'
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
        delivery_label: 'entrega jun/2027 a dez/2028',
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
      expect(screen.getByText('2 de 4 disponíveis')).toBeInTheDocument()
      expect(screen.getByText('2 disponíveis')).toBeInTheDocument()
      expect(screen.getByText('entrega jun/2027 a dez/2028')).toBeInTheDocument()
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
    expect(screen.getByText('Correção pelo INCC')).toBeInTheDocument()
    expect(screen.getByText('Rua das Flores, 120 · Centro · São Paulo / SP')).toBeInTheDocument()
    expect(screen.getByText('2 torres')).toBeInTheDocument()
    expect(screen.getByText('8 a 12 pavimentos')).toBeInTheDocument()
    expect(screen.getByText('2 subsolos')).toBeInTheDocument()
    expect(fact('Faixa de valor')).toHaveTextContent(/R\$\s100\.000 a R\$\s443\.000/)
    expect(screen.getByText('1 reservada')).toBeInTheDocument()
    expect(screen.getByText('1 vendida')).toBeInTheDocument()
    expect(screen.getByText('1 indisponível')).toBeInTheDocument()

    const article = screen.getByRole('link', { name: 'Residencial Aurora' }).closest('article')
    expect(article).not.toBeNull()
    const badge = within(article as HTMLElement).getByText('Publicado')
    expect(badge.closest('.relative')).toContainElement(badge)
    expect(screen.queryByText('Disponível')).not.toBeInTheDocument()
    expect(screen.queryByText('Pré-reserva')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Publicados' }).querySelector('svg')).not.toBeNull()
    expect(screen.getByRole('tab', { name: 'Rascunhos' }).querySelector('svg')).not.toBeNull()
    expect(screen.getByRole('tab', { name: 'Inativo' }).querySelector('svg')).not.toBeNull()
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
    expect(screen.getByText('3 quadras')).toBeInTheDocument()
    expect(fact('Faixa de valor')).toHaveTextContent('Sem preço')
    expect(screen.queryByText('Pavimentos')).not.toBeInTheDocument()
  })

  it('labels house and townhouse drafts and keeps them out of the tower wizard', async () => {
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([
      { ...verticalBuilding, id: 'h-1', slug: 'casa-do-lago', name: 'Casa do Lago', form: 'house', published: false, wizard_completed_at: null },
      { ...verticalBuilding, id: 't-1', slug: 'vila-sobrados', name: 'Vila dos Sobrados', form: 'townhouse', published: false, wizard_completed_at: null },
      { ...verticalBuilding, id: 'v-1', slug: 'torre-nova', name: 'Torre Nova', form: 'vertical', published: false, wizard_completed_at: null },
    ])

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    const house = await screen.findByRole('link', { name: 'Casa do Lago' })
    const townhouse = screen.getByRole('link', { name: 'Vila dos Sobrados' })

    expect(house).toHaveAttribute('href', '/buildings/h-1/house')
    expect(townhouse).toHaveAttribute('href', '/buildings/t-1/townhouses')
    expect(screen.getByRole('link', { name: 'Torre Nova' })).toHaveAttribute('href', '/buildings/v-1/wizard')
    expect(within(house.closest('article') as HTMLElement).getByText('Casa')).toBeInTheDocument()
    expect(within(townhouse.closest('article') as HTMLElement).getByText('Sobrados')).toBeInTheDocument()
    expect(within(house.closest('article') as HTMLElement).getByText('2 unidades')).toBeInTheDocument()
    expect(within(house.closest('article') as HTMLElement).queryByText(/quadra/i)).not.toBeInTheDocument()
  })

  it('shows the house unit and keeps blocks on sobrados even when the hidden block is counted', async () => {
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([
      {
        ...verticalBuilding,
        id: 'h-1',
        name: 'Casa do Lago',
        form: 'house',
        units_summary: { total: 1, available: 1, pre_reserved: 0, reserved: 0, sold: 0, unavailable: 0 },
        list_card: {
          towers_count: 0,
          blocks_count: 1,
          floors_above: null,
          basements: null,
          price_min: null,
          price_max: null,
        },
      },
      {
        ...verticalBuilding,
        id: 't-1',
        name: 'Vila dos Sobrados',
        form: 'townhouse',
        list_card: {
          towers_count: 0,
          blocks_count: 2,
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

    const house = await screen.findByRole('link', { name: 'Casa do Lago' })
    const townhouse = screen.getByRole('link', { name: 'Vila dos Sobrados' })

    expect(within(house.closest('article') as HTMLElement).getByText('1 unidade')).toBeInTheDocument()
    expect(within(house.closest('article') as HTMLElement).queryByText(/quadra/i)).not.toBeInTheDocument()
    expect(within(house.closest('article') as HTMLElement).queryByText(/pavimento/i)).not.toBeInTheDocument()
    expect(within(townhouse.closest('article') as HTMLElement).getByText('2 quadras')).toBeInTheDocument()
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

    await user.click(await screen.findByRole('button', { name: 'Ver unidades de Residencial Aurora' }))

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

  it('lists the house unit without its hidden block', async () => {
    const user = userEvent.setup()
    const house = {
      ...verticalBuilding,
      id: 'h-1',
      name: 'Casa do Lago',
      form: 'house' as const,
      units_summary: { total: 1, available: 1, pre_reserved: 0, reserved: 0, sold: 0, unavailable: 0 },
      list_card: {
        towers_count: 0,
        blocks_count: 1,
        floors_above: null,
        basements: null,
        price_min: null,
        price_max: null,
      },
    }
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([house])
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...house,
      units: [
        {
          id: 'u-1',
          code: 'L1',
          floor: null,
          area_m2: null,
          price: null,
          status: 'available',
          block: { id: 'blk-1', name: 'Casa', sort_order: 0 },
        },
      ],
    })

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Ver unidades de Casa do Lago' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Unidade e status.')).toBeInTheDocument()
    expect(within(dialog).getByRole('columnheader', { name: 'Unidade' })).toBeInTheDocument()
    expect(within(dialog).getByText('L1')).toBeInTheDocument()
    expect(within(dialog).queryByRole('columnheader', { name: 'Quadra' })).not.toBeInTheDocument()
    expect(within(dialog).queryByText('Casa')).not.toBeInTheDocument()
    expect(within(dialog).queryByText(/pavimento/i)).not.toBeInTheDocument()
  })

  it('filters by name and address and adds a building type from the header', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([
      verticalBuilding,
      {
        ...verticalBuilding,
        id: 'b-2',
        name: 'Loteamento Serra',
        street: 'Rua do Porto',
        number: '10',
        neighborhood: 'Centro',
        city: 'Bento Gonçalves',
        state: 'RS',
      },
    ])

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Loteamento Serra')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filtros' })).not.toBeInTheDocument()
    const search = screen.getByLabelText('Localizar')
    await user.type(search, 'se')
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350))
    })
    expect(screen.getByText('Residencial Aurora')).toBeInTheDocument()
    expect(screen.getByText('Loteamento Serra')).toBeInTheDocument()

    await user.type(search, 'rra')
    await waitFor(() => expect(screen.queryByText('Residencial Aurora')).not.toBeInTheDocument())
    expect(screen.getByText('Loteamento Serra')).toBeInTheDocument()

    await user.clear(search)
    expect(screen.getByText('Residencial Aurora')).toBeInTheDocument()

    await user.type(search, 'goncalves')
    await waitFor(() => expect(screen.queryByText('Residencial Aurora')).not.toBeInTheDocument())
    expect(screen.getByText('Loteamento Serra')).toBeInTheDocument()

    await user.clear(search)
    expect(screen.getByText('Residencial Aurora')).toBeInTheDocument()
    await user.type(search, 'porto')
    await waitFor(() => expect(screen.queryByText('Residencial Aurora')).not.toBeInTheDocument())
    expect(screen.getByText('Loteamento Serra')).toBeInTheDocument()
  })

  it('loads published buildings by default and the other statuses only when selected', async () => {
    const user = userEvent.setup()
    const draft = {
      ...verticalBuilding,
      id: 'b-2',
      name: 'Loteamento Serra',
      published: false,
      wizard_completed_at: null,
    }
    const inactive = {
      ...verticalBuilding,
      id: 'b-3',
      name: 'Jardim Encerrado',
      published: false,
      deactivated_at: '2026-12-01T10:00:00Z',
      units_summary: { total: 0, available: 0, pre_reserved: 0, reserved: 0, sold: 0, unavailable: 0 },
    }
    const listBuildings = vi.spyOn(api.builderApi, 'listBuildings').mockImplementation(async (status) => {
      if (status === 'draft') return [draft]
      if (status === 'inactive') return [inactive]

      return [verticalBuilding]
    })

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Residencial Aurora')).toBeInTheDocument()
    expect(screen.queryByText('Loteamento Serra')).not.toBeInTheDocument()
    expect(screen.queryByText('Jardim Encerrado')).not.toBeInTheDocument()
    expect(listBuildings).toHaveBeenCalledWith('published')
    expect(screen.getByRole('tab', { name: 'Publicados' })).toHaveAttribute('aria-selected', 'true')

    await user.click(screen.getByRole('tab', { name: 'Rascunhos' }))
    expect(await screen.findByText('Loteamento Serra')).toBeInTheDocument()
    expect(screen.queryByText('Residencial Aurora')).not.toBeInTheDocument()
    expect(listBuildings).toHaveBeenCalledWith('draft')

    await user.click(screen.getByRole('tab', { name: 'Inativo' }))
    expect(await screen.findByText('Jardim Encerrado')).toBeInTheDocument()
    expect(screen.queryByText('Loteamento Serra')).not.toBeInTheDocument()
    expect(listBuildings).toHaveBeenCalledWith('inactive')
  })

  it('drops the previous tab when the next listing fails', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'listBuildings').mockImplementation(async (status) => {
      if (status === 'draft') {
        throw new Error('fail')
      }

      return [verticalBuilding]
    })

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Residencial Aurora')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Rascunhos' }))

    expect(await screen.findByText('Não foi possível carregar os empreendimentos.')).toBeInTheDocument()
    expect(screen.queryByText('Residencial Aurora')).not.toBeInTheDocument()
    expect(screen.getByText('Nenhum rascunho.')).toBeInTheDocument()
  })

  it('keeps the selected tab when an older listing resolves later', async () => {
    const user = userEvent.setup()
    let releasePublished: (buildings: api.Building[]) => void = () => {}
    const published = new Promise<api.Building[]>((resolve) => {
      releasePublished = resolve
    })
    const draft = {
      ...verticalBuilding,
      id: 'b-2',
      name: 'Loteamento Serra',
      published: false,
      wizard_completed_at: null,
    }

    vi.spyOn(api.builderApi, 'listBuildings').mockImplementation((status) => {
      if (status === 'published') {
        return published
      }

      return Promise.resolve([draft])
    })

    render(
      <MemoryRouter>
        <BuildingsPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('tab', { name: 'Rascunhos' }))
    expect(await screen.findByText('Loteamento Serra')).toBeInTheDocument()

    await act(async () => {
      releasePublished([verticalBuilding])
      await published
    })

    expect(screen.queryByText('Residencial Aurora')).not.toBeInTheDocument()
    expect(screen.getByText('Loteamento Serra')).toBeInTheDocument()
  })

  it('opens the building type menu from Adicionar', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([])

    render(
      <MemoryRouter initialEntries={['/buildings']}>
        <Routes>
          <Route path="/buildings" element={<BuildingsPage />} />
          <Route path="/buildings/new" element={<p>Wizard edifício</p>} />
          <Route path="/buildings/new/subdivision" element={<p>Wizard loteamento</p>} />
          <Route path="/buildings/new/house" element={<p>Wizard casa</p>} />
          <Route path="/buildings/new/townhouses" element={<p>Wizard sobrados</p>} />
          <Route path="/buildings/new/houses" element={<p>Wizard geminados</p>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByRole('menuitem', { name: 'Edifício' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Loteamento' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Casa' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Sobrados' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Geminados' })).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Casa' }))
    expect(await screen.findByText('Wizard casa')).toBeInTheDocument()
  })

  it('opens sobrados and geminados from the add menu', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'listBuildings').mockResolvedValue([])

    const { unmount } = render(
      <MemoryRouter initialEntries={['/buildings']}>
        <Routes>
          <Route path="/buildings" element={<BuildingsPage />} />
          <Route path="/buildings/new/townhouses" element={<p>Wizard sobrados</p>} />
          <Route path="/buildings/new/houses" element={<p>Wizard geminados</p>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Adicionar' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sobrados' }))
    expect(await screen.findByText('Wizard sobrados')).toBeInTheDocument()
    unmount()

    render(
      <MemoryRouter initialEntries={['/buildings']}>
        <Routes>
          <Route path="/buildings" element={<BuildingsPage />} />
          <Route path="/buildings/new/houses" element={<p>Wizard geminados</p>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Adicionar' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Geminados' }))
    expect(await screen.findByText('Wizard geminados')).toBeInTheDocument()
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

    await screen.findByText('Nenhum empreendimento publicado.')
    expect(screen.queryByRole('button', { name: 'Adicionar' })).not.toBeInTheDocument()
  })
})
