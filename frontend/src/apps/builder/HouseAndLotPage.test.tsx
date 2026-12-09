import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HouseAndLotPage } from '@/apps/builder/HouseAndLotPage'
import { HousePage } from '@/apps/builder/HousePage'
import * as api from '@/lib/api'
import type { Building, HouseAndLotStructure } from '@/lib/api'

const building: Building = {
  id: 'house-1',
  slug: 'casas-do-parque',
  name: 'Casas do Parque',
  form: 'semi_detached',
  category: 'residential',
  description: null,
  city: 'Campinas',
  state: 'SP',
  published: false,
  seo_title: null,
  seo_description: null,
  price_mode: 'incc',
  wizard_step: 2,
}

const structure: HouseAndLotStructure = {
  building_id: 'house-1',
  blocks: [
    {
      id: 'block-1',
      name: 'Quadra A',
      layout: 'single',
      sort_order: 0,
      lots: [
        {
          id: 'lot-item-1',
          code: '1',
          grid_column: 1,
          sort_order: 0,
          area_m2: '360.00',
          frontage_m: '12.00',
          rear_m: '12.00',
          left_side_m: '30.00',
          right_side_m: '30.00',
          corner: false,
          price: '480000.00',
          status: 'available',
          locked: true,
          house: {
            built_area_m2: '92.00',
            bedrooms: 3,
            suites: 1,
            bathrooms: 2,
            powder_rooms: 1,
            balconies: 1,
            parking_spaces: 2,
            solar_position: 'north',
            sun_period: null,
            ceiling_type: null,
            opening_type: null,
            flooring_type: null,
          },
        },
      ],
    },
  ],
}

function switchInput(toggle: HTMLElement): HTMLInputElement {
  const checkbox =
    toggle.querySelector('input[type="checkbox"]') ?? toggle.parentElement?.querySelector('input[type="checkbox"]')

  if (!(checkbox instanceof HTMLInputElement)) {
    throw new Error('Switch sem input')
  }

  return checkbox
}

function renderHouses(path = '/buildings/new/houses') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/buildings/new/townhouses" element={<HouseAndLotPage />} />
        <Route path="/buildings/:buildingId/townhouses" element={<HouseAndLotPage />} />
        <Route path="/buildings/new/houses" element={<HouseAndLotPage />} />
        <Route path="/buildings/:buildingId/houses" element={<HouseAndLotPage />} />
        <Route path="/buildings/:buildingId/house" element={<HousePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('HouseAndLotPage', () => {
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
    vi.spyOn(api.builderApi, 'pendingActionsCount').mockResolvedValue({ count: 0, witness_scope: false })
    vi.spyOn(api.builderApi, 'listBuildingMedia').mockResolvedValue([])
  })

  it('creates houses with land and copies the house sheet onto a new lot', async () => {
    const user = userEvent.setup()
    const createBuilding = vi.spyOn(api.builderApi, 'createBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(building)
    const replaceHouseAndLot = vi.spyOn(api.builderApi, 'replaceHouseAndLot').mockResolvedValue(structure)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'house-1',
      blocks: [],
    })

    renderHouses()

    expect(screen.getByRole('button', { name: '1. Dados básicos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '4. Fotos e descritivo' })).toBeInTheDocument()
    expect(screen.queryByText(/pavimentos/i)).not.toBeInTheDocument()

    expect(screen.queryByRole('radio', { name: /Quadra/ })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Casas do Parque')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(createBuilding).toHaveBeenCalled())
    expect(createBuilding).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Casas do Parque',
      form: 'semi_detached',
      block_naming: 'letters',
    }))

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    const fileira = screen.getByRole('button', { name: /^Lotes$/ })
    expect(fileira).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('button', { name: 'Quadra A' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Nome da quadra')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Quadra/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Categoria da casa')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Vagas'), '2')
    await user.type(screen.getByLabelText('Quartos'), '3')
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    await user.click(screen.getByRole('button', { name: 'Lote 2' }))

    expect(screen.getByLabelText('Quartos')).toHaveValue('3')
    expect(screen.getByLabelText('Número do lote')).toHaveValue('2')

    await user.click(fileira)
    expect(fileira).toHaveAttribute('aria-expanded', 'false')
    await user.click(fileira)
    expect(fileira).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(replaceHouseAndLot).toHaveBeenCalled())
    const block = replaceHouseAndLot.mock.calls[0][1].blocks[0]
    expect(block.name).toBe('Quadra')
    expect(block.layout).toBe('single')
    const lots = block.lots
    expect(lots).toHaveLength(2)
    expect(lots[0].house).toEqual(expect.objectContaining({
      bedrooms: 3,
      parking_spaces: 2,
    }))
    expect(lots[0].house).not.toHaveProperty('category')
    expect(lots[1]).toEqual(expect.objectContaining({
      code: '2',
      status: 'available',
      house: expect.objectContaining({
        bedrooms: 3,
        parking_spaces: 2,
      }),
    }))
    expect(lots[1]).not.toHaveProperty('id')
    expect(await screen.findByRole('heading', { name: 'Revisão estrutural' })).toBeInTheDocument()
  })

  it('names both blocks when the second quadra is added', async () => {
    const user = userEvent.setup()
    const createBuilding = vi.spyOn(api.builderApi, 'createBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'house-1',
      blocks: [],
    })

    renderHouses()

    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Casas do Parque')
    expect(screen.queryByText('Padrão das quadras')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(createBuilding).toHaveBeenCalledWith(expect.objectContaining({
      block_naming: 'letters',
    })))
    expect(await screen.findByRole('button', { name: /^Lotes$/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar quadra' }))

    expect(screen.getByRole('button', { name: 'Quadra A' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quadra B' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Quadra A, B, C ...' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'Quadra 01, 02, ...' }))

    expect(screen.getByRole('button', { name: 'Quadra 01' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quadra 02' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quadra A' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ações da quadra Quadra 02' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Remover quadra' }))

    expect(screen.getByRole('button', { name: /^Lotes$/ })).toBeInTheDocument()
    expect(screen.queryByText('Padrão das quadras')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quadra 01' })).not.toBeInTheDocument()
  })

  it('keeps a custom quadra name when there is only one', async () => {
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      ...structure,
      blocks: [{ ...structure.blocks[0], name: 'Frente' }],
    })

    renderHouses('/buildings/house-1/houses')

    expect(await screen.findByRole('button', { name: 'Frente' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Lotes$/ })).not.toBeInTheDocument()
  })

  it('saves the delivery month from the identity step', async () => {
    const user = userEvent.setup()
    const updateBuilding = vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...building,
      wizard_step: 1,
      delivery_month: null,
      ready_to_move: false,
    })
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'house-1',
      blocks: [],
    })

    renderHouses('/buildings/house-1/houses')

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    expect(screen.getByLabelText('Previsão de entrega')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Previsão de entrega'), { target: { value: '2027-06' } })
    fireEvent.click(switchInput(screen.getByRole('switch', { name: 'Pronto para morar' })))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(updateBuilding).toHaveBeenCalledWith('house-1', expect.objectContaining({
      form: 'semi_detached',
      delivery_month: '2027-06',
      ready_to_move: true,
    })))
  })

  it('does not send an inherited ready flag when the month is empty', async () => {
    const user = userEvent.setup()
    const updateBuilding = vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...building,
      wizard_step: 1,
      delivery_month: null,
      ready_to_move: true,
    })
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'house-1',
      blocks: [],
    })

    renderHouses('/buildings/house-1/houses')

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(updateBuilding).toHaveBeenCalledWith('house-1', expect.objectContaining({
      form: 'semi_detached',
      delivery_month: null,
      ready_to_move: false,
    })))
  })

  it('keeps a locked house read-only', async () => {
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue(structure)

    renderHouses('/buildings/house-1/houses')

    expect(await screen.findByLabelText('Vagas')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remover lote' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Duplicar' })).toBeEnabled()
  })

  it('creates townhouses on the townhouses route and keeps a single row without a category', async () => {
    const user = userEvent.setup()
    const townhouse = { ...building, id: 'town-1', form: 'townhouse' as const, name: 'Vila dos Sobrados' }
    const createBuilding = vi.spyOn(api.builderApi, 'createBuilding').mockResolvedValue(townhouse)
    vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(townhouse)
    const replaceTownhouses = vi.spyOn(api.builderApi, 'replaceTownhouses').mockResolvedValue({
      ...structure,
      building_id: 'town-1',
    })
    const replaceHouseAndLot = vi.spyOn(api.builderApi, 'replaceHouseAndLot').mockResolvedValue(structure)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(townhouse)
    vi.spyOn(api.builderApi, 'getTownhouses').mockResolvedValue({
      building_id: 'town-1',
      blocks: [],
    })

    renderHouses('/buildings/new/townhouses')

    expect(screen.getByRole('heading', { name: 'Sobrados' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Comece pelos sobrados' })).toBeInTheDocument()
    expect(screen.getByText('Quadras e lotes')).toBeInTheDocument()
    expect(screen.queryByText(/pavimentos/i)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Vila dos Sobrados')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(createBuilding).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Vila dos Sobrados',
      form: 'townhouse',
    })))

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Lotes$/ })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Quadra/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Categoria da casa')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /coluna/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/coluna dupla/i)).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Vagas'), '2')
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(replaceTownhouses).toHaveBeenCalled())
    expect(replaceHouseAndLot).not.toHaveBeenCalled()
    const block = replaceTownhouses.mock.calls[0][1].blocks[0]
    expect(block.name).toBe('Quadra')
    expect(block.layout).toBe('single')
    expect(block.lots).toHaveLength(2)
    expect(block.lots[0].house).not.toHaveProperty('category')
    expect(await screen.findByRole('heading', { name: 'Revisão estrutural' })).toBeInTheDocument()
  })

  it.each([
    {
      form: 'townhouse' as const,
      path: '/buildings/town-1/townhouses',
      load: 'getTownhouses' as const,
      save: 'replaceTownhouses' as const,
    },
    {
      form: 'semi_detached' as const,
      path: '/buildings/house-1/houses',
      load: 'getHouseAndLot' as const,
      save: 'replaceHouseAndLot' as const,
    },
  ])('shows the API error when $form is saved with a single unit', async ({ form, path, load, save }) => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...building,
      id: form === 'townhouse' ? 'town-1' : 'house-1',
      form,
      wizard_step: 2,
    })
    vi.spyOn(api.builderApi, load).mockResolvedValue({
      building_id: form === 'townhouse' ? 'town-1' : 'house-1',
      blocks: [
        {
          ...structure.blocks[0],
          layout: 'double',
        },
      ],
    })
    const replace = vi.spyOn(api.builderApi, save).mockRejectedValue(
      new api.ApiRequestError('The given data was invalid.', 422, {
        blocks: ['Sobrados e geminados precisam de pelo menos duas unidades.'],
      }),
    )

    renderHouses(path)

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Categoria da casa')).not.toBeInTheDocument()
    expect(screen.queryByText(/coluna dupla/i)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(replace).toHaveBeenCalled())
    expect(replace.mock.calls[0][1].blocks[0].layout).toBe('single')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sobrados e geminados precisam de pelo menos duas unidades.',
    )
  })

  it('sends a house opened on the geminados route to the house sheet', async () => {
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...building,
      form: 'house',
      name: 'Casa do Lago',
      wizard_step: 2,
    })
    const getHouse = vi.spyOn(api.builderApi, 'getHouse').mockResolvedValue({
      building_id: 'house-1',
      unit: null,
    })
    const getHouseAndLot = vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'house-1',
      blocks: [],
    })

    renderHouses('/buildings/house-1/houses')

    expect(await screen.findByRole('heading', { name: 'Terreno e casa' })).toBeInTheDocument()
    expect(getHouse).toHaveBeenCalledWith('house-1')
    expect(getHouseAndLot).not.toHaveBeenCalled()
  })
})
