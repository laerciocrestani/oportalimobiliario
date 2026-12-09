import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HousePage } from '@/apps/builder/HousePage'
import * as api from '@/lib/api'
import type { Building, HouseStructure } from '@/lib/api'

const building: Building = {
  id: 'house-1',
  slug: 'casa-do-lago',
  name: 'Casa do Lago',
  form: 'house',
  category: 'residential',
  description: null,
  city: 'Campinas',
  state: 'SP',
  published: false,
  seo_title: null,
  seo_description: null,
  price_mode: 'incc',
  wizard_step: 1,
}

const stored: HouseStructure = {
  building_id: 'house-1',
  unit: {
    id: 'unit-1',
    code: 'A1',
    area_m2: '360.00',
    frontage_m: '12.00',
    rear_m: null,
    left_side_m: null,
    right_side_m: null,
    corner: false,
    price: null,
    status: 'available',
    locked: false,
    house: {
      built_area_m2: null,
      bedrooms: 3,
      suites: null,
      bathrooms: null,
      powder_rooms: null,
      balconies: null,
      parking_spaces: 2,
      solar_position: null,
      sun_period: null,
      ceiling_type: null,
      opening_type: null,
      flooring_type: null,
    },
  },
}

function switchInput(toggle: HTMLElement): HTMLInputElement {
  const checkbox =
    toggle.querySelector('input[type="checkbox"]') ?? toggle.parentElement?.querySelector('input[type="checkbox"]')

  if (!(checkbox instanceof HTMLInputElement)) {
    throw new Error('Switch sem input')
  }

  return checkbox
}

function renderHouse(path = '/buildings/new/house') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/buildings/new/house" element={<HousePage />} />
        <Route path="/buildings/:buildingId/house" element={<HousePage />} />
        <Route path="/buildings/:buildingId/subdivision" element={<p>Loteamento</p>} />
        <Route path="/buildings/:buildingId/edit" element={<p>Torres</p>} />
        <Route path="/buildings/:buildingId" element={<p>Detalhe</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('HousePage', () => {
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

  it('saves one house sheet and does not offer a block or a second unit', async () => {
    const user = userEvent.setup()
    const createBuilding = vi.spyOn(api.builderApi, 'createBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(building)
    const replaceHouse = vi.spyOn(api.builderApi, 'replaceHouse').mockResolvedValue(stored)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getHouse').mockResolvedValue({
      building_id: 'house-1',
      unit: null,
    })

    renderHouse()

    expect(screen.getByRole('button', { name: '1. Dados básicos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2. Casa' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Quadra/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/pavimento/i)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Casa do Lago')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(createBuilding).toHaveBeenCalled())
    expect(createBuilding.mock.calls[0][0]).toEqual(expect.objectContaining({
      name: 'Casa do Lago',
      form: 'house',
    }))
    expect(createBuilding.mock.calls[0][0]).not.toHaveProperty('block_naming')

    expect(await screen.findByRole('heading', { name: 'Terreno e casa' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /quadra/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /lote/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Duplicar' })).not.toBeInTheDocument()
    expect(screen.queryByText(/pavimento/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/quadra/i)).not.toBeInTheDocument()

    await user.clear(screen.getByLabelText('Código'))
    await user.type(screen.getByLabelText('Código'), 'A1')
    await user.type(screen.getByLabelText('Área total (m²)'), '360')
    await user.selectOptions(screen.getByLabelText('Vagas'), '2')
    await user.type(screen.getByLabelText('Quartos'), '3')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(replaceHouse).toHaveBeenCalled())
    const payload = replaceHouse.mock.calls[0][1]
    expect(payload).toEqual(expect.objectContaining({
      code: 'A1',
      area_m2: 360,
      corner: false,
      house: expect.objectContaining({
        bedrooms: 3,
        parking_spaces: 2,
      }),
    }))
    expect(payload).not.toHaveProperty('blocks')
    expect(payload.house).not.toHaveProperty('category')
    expect(await screen.findByRole('heading', { name: 'Revisão da ficha' })).toBeInTheDocument()
    expect(screen.queryByText(/quadra/i)).not.toBeInTheDocument()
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
    vi.spyOn(api.builderApi, 'getHouse').mockResolvedValue({
      building_id: 'house-1',
      unit: null,
    })

    renderHouse('/buildings/house-1/house')

    expect(await screen.findByRole('heading', { name: 'Terreno e casa' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    fireEvent.change(screen.getByLabelText('Previsão de entrega'), { target: { value: '2027-06' } })
    fireEvent.click(switchInput(screen.getByRole('switch', { name: 'Pronto para morar' })))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(updateBuilding).toHaveBeenCalledWith('house-1', expect.objectContaining({
      form: 'house',
      delivery_month: '2027-06',
      ready_to_move: true,
    })))
  })

  it('keeps a locked house read-only', async () => {
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({ ...building, wizard_step: 2 })
    vi.spyOn(api.builderApi, 'getHouse').mockResolvedValue({
      ...stored,
      unit: stored.unit ? { ...stored.unit, locked: true } : null,
    })

    renderHouse('/buildings/house-1/house')

    expect(await screen.findByLabelText('Código')).toBeDisabled()
    expect(screen.getByLabelText('Quartos')).toBeDisabled()
    expect(screen.getByLabelText('Vagas')).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Esquina' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Duplicar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /segunda/i })).not.toBeInTheDocument()
  })

  it('does not open the house sheet for another form', async () => {
    const getHouse = vi.spyOn(api.builderApi, 'getHouse')
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...building,
      form: 'subdivision',
    })

    renderHouse('/buildings/house-1/house')

    expect(await screen.findByText('Loteamento')).toBeInTheDocument()
    expect(getHouse).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Quartos')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /quadra/i })).not.toBeInTheDocument()
  })

  it('sends a vertical building away from the house route', async () => {
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      ...building,
      form: 'vertical',
    })

    renderHouse('/buildings/house-1/house')

    expect(await screen.findByText('Torres')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Terreno e casa' })).not.toBeInTheDocument()
  })
})
