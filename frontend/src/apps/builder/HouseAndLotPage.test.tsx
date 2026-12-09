import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HouseAndLotPage } from '@/apps/builder/HouseAndLotPage'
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
            category: 'semi_detached',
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
        <Route path="/buildings/new/houses" element={<HouseAndLotPage />} />
        <Route path="/buildings/:buildingId/houses" element={<HouseAndLotPage />} />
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

    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Casas do Parque')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(createBuilding).toHaveBeenCalled())
    expect(createBuilding).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Casas do Parque',
      form: 'semi_detached',
      block_naming: 'letters',
    }))

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar quadra' }))
    await user.selectOptions(screen.getByLabelText('Categoria da casa'), 'semi_detached')
    await user.selectOptions(screen.getByLabelText('Vagas'), '2')
    await user.type(screen.getByLabelText('Quartos'), '3')
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    await user.click(screen.getByRole('button', { name: 'Lote 2' }))

    expect(screen.getByLabelText('Categoria da casa')).toHaveValue('semi_detached')
    expect(screen.getByLabelText('Quartos')).toHaveValue('3')
    expect(screen.getByLabelText('Número do lote')).toHaveValue('2')

    const quadra = screen.getByRole('button', { name: 'Quadra A' })
    expect(quadra).toHaveAttribute('aria-expanded', 'true')
    await user.click(quadra)
    expect(quadra).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByLabelText('Nome da quadra')).toHaveValue('Quadra A')
    await user.click(quadra)
    expect(quadra).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(replaceHouseAndLot).toHaveBeenCalled())
    const lots = replaceHouseAndLot.mock.calls[0][1].blocks[0].lots
    expect(lots).toHaveLength(2)
    expect(lots[0].house).toEqual(expect.objectContaining({
      category: 'semi_detached',
      bedrooms: 3,
      parking_spaces: 2,
    }))
    expect(lots[1]).toEqual(expect.objectContaining({
      code: '2',
      status: 'available',
      house: expect.objectContaining({
        category: 'semi_detached',
        bedrooms: 3,
        parking_spaces: 2,
      }),
    }))
    expect(lots[1]).not.toHaveProperty('id')
    expect(await screen.findByRole('heading', { name: 'Revisão estrutural' })).toBeInTheDocument()
  })

  it('names the next block with numbers when that pattern is selected', async () => {
    const user = userEvent.setup()
    const numbered = { ...building, block_naming: 'numbers' as const }
    const createBuilding = vi.spyOn(api.builderApi, 'createBuilding').mockResolvedValue(numbered)
    vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(numbered)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(numbered)
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'house-1',
      blocks: [],
    })

    renderHouses()

    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Casas do Parque')
    await user.click(screen.getByRole('radio', { name: 'Quadra 01, 02, ...' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(createBuilding).toHaveBeenCalledWith(expect.objectContaining({
      block_naming: 'numbers',
    })))
    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar quadra' }))

    expect(screen.getByRole('button', { name: 'Quadra 01' })).toBeInTheDocument()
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

    expect(await screen.findByLabelText('Categoria da casa')).toBeDisabled()
    expect(screen.getByLabelText('Vagas')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remover lote' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Duplicar' })).toBeEnabled()
  })
})
