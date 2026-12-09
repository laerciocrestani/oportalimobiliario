import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SubdivisionPage } from '@/apps/builder/SubdivisionPage'
import * as api from '@/lib/api'
import type { Building, SubdivisionStructure } from '@/lib/api'

const building: Building = {
  id: 'lot-1',
  slug: 'loteamento-das-palmeiras',
  name: 'Loteamento das Palmeiras',
  form: 'subdivision',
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

const structure: SubdivisionStructure = {
  building_id: 'lot-1',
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
          price: '250000.00',
          status: 'available',
          locked: true,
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

function renderSubdivision(path = '/buildings/new/subdivision') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/buildings/new/subdivision" element={<SubdivisionPage />} />
        <Route path="/buildings/:buildingId/subdivision" element={<SubdivisionPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('SubdivisionPage', () => {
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

  it('creates a subdivision and copies lot characteristics into a new lot', async () => {
    const user = userEvent.setup()
    const createBuilding = vi.spyOn(api.builderApi, 'createBuilding').mockResolvedValue(building)
    const updateBuilding = vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(building)
    const replaceSubdivision = vi.spyOn(api.builderApi, 'replaceSubdivision').mockResolvedValue(structure)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getSubdivision').mockResolvedValue({
      building_id: 'lot-1',
      blocks: [],
    })

    renderSubdivision()

    expect(screen.getByRole('button', { name: '1. Dados básicos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2. Estrutura' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '3. Revisão estrutural' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '4. Fotos e descritivo' })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Loteamento das Palmeiras')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(createBuilding).toHaveBeenCalled())
    expect(createBuilding).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Loteamento das Palmeiras',
      form: 'subdivision',
      block_naming: 'letters',
    }))

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar quadra' }))
    await user.click(screen.getByRole('button', { name: 'Ações da quadra Quadra A' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Adicionar lote' }))

    await user.type(screen.getByLabelText('Área total (m²)'), '360')
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    await user.click(screen.getByRole('button', { name: 'Lote 3' }))

    expect(screen.getByLabelText('Número do lote')).toHaveValue('3')
    expect(screen.getByLabelText('Área total (m²)')).toHaveValue('360')

    await user.click(screen.getByRole('button', { name: 'Ações do lote 3' }))
    expect(await screen.findByRole('menuitem', { name: 'Duplicar lote' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Copiar características do lote' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Colar características' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Marcar como não vendável' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Remover lote' })).toBeInTheDocument()
    await user.keyboard('{Escape}')

    const quadra = screen.getByRole('button', { name: 'Quadra A' })
    expect(quadra).toHaveAttribute('aria-expanded', 'true')
    await user.click(quadra)
    expect(quadra).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByLabelText('Nome da quadra')).toHaveValue('Quadra A')
    await user.click(quadra)
    expect(quadra).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(replaceSubdivision).toHaveBeenCalled())
    expect(replaceSubdivision).toHaveBeenCalledWith('lot-1', {
      blocks: [
        expect.objectContaining({
          name: 'Quadra A',
          layout: 'single',
          lots: [
            expect.objectContaining({ code: '1', area_m2: 360, status: 'available' }),
            expect.objectContaining({ code: '2', area_m2: null, status: 'available' }),
            expect.objectContaining({ code: '3', area_m2: 360, status: 'available' }),
          ],
        }),
      ],
    })
    expect(replaceSubdivision.mock.calls[0][1].blocks[0].lots[2]).not.toHaveProperty('id')
    expect(updateBuilding).toHaveBeenCalledWith('lot-1', expect.objectContaining({ wizard_step: 2 }))
    expect(await screen.findByRole('heading', { name: 'Revisão estrutural' })).toBeInTheDocument()
  })

  it('names the next block with numbers when that pattern is selected', async () => {
    const user = userEvent.setup()
    const numbered = { ...building, block_naming: 'numbers' as const }
    const createBuilding = vi.spyOn(api.builderApi, 'createBuilding').mockResolvedValue(numbered)
    vi.spyOn(api.builderApi, 'updateBuilding').mockResolvedValue(numbered)
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(numbered)
    vi.spyOn(api.builderApi, 'getSubdivision').mockResolvedValue({
      building_id: 'lot-1',
      blocks: [],
    })

    renderSubdivision()

    await user.type(screen.getByLabelText(/Nome do empreendimento/), 'Loteamento das Palmeiras')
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
    vi.spyOn(api.builderApi, 'getSubdivision').mockResolvedValue({
      building_id: 'lot-1',
      blocks: [],
    })

    renderSubdivision('/buildings/lot-1/subdivision')

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    expect(screen.getByLabelText('Previsão de entrega')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Previsão de entrega'), { target: { value: '2027-12' } })
    fireEvent.click(switchInput(screen.getByRole('switch', { name: 'Pronto para morar' })))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(updateBuilding).toHaveBeenCalledWith('lot-1', expect.objectContaining({
      form: 'subdivision',
      delivery_month: '2027-12',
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
    vi.spyOn(api.builderApi, 'getSubdivision').mockResolvedValue({
      building_id: 'lot-1',
      blocks: [],
    })

    renderSubdivision('/buildings/lot-1/subdivision')

    expect(await screen.findByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(() => expect(updateBuilding).toHaveBeenCalledWith('lot-1', expect.objectContaining({
      form: 'subdivision',
      delivery_month: null,
      ready_to_move: false,
    })))
  })

  it('keeps a locked lot read-only', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue(building)
    vi.spyOn(api.builderApi, 'getSubdivision').mockResolvedValue(structure)

    renderSubdivision('/buildings/lot-1/subdivision')

    expect(await screen.findByDisplayValue('360.00')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remover lote' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Duplicar' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Ações da quadra Quadra A' }))
    expect(await screen.findByRole('menuitem', { name: 'Remover quadra' })).toHaveAttribute('aria-disabled', 'true')
  })
})
