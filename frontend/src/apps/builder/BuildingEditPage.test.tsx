import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BuildingEditPage } from '@/apps/builder/BuildingEditPage'
import { HouseAndLotPage } from '@/apps/builder/HouseAndLotPage'
import { HousePage } from '@/apps/builder/HousePage'
import { SubdivisionPage } from '@/apps/builder/SubdivisionPage'
import * as api from '@/lib/api'

describe('BuildingEditPage', () => {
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
  })

  it('renders edit form and gallery with back link', async () => {
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      id: '1',
      slug: 'residencial-aurora',
      name: 'Residencial Aurora',
      description: 'Descrição',
      city: 'São Paulo',
      state: 'SP',
      published: true,
      seo_title: null,
      seo_description: null,
    })
    vi.spyOn(api.builderApi, 'listBuildingMedia').mockResolvedValue([])
    vi.spyOn(api.builderApi, 'listAmenities').mockResolvedValue([])
    vi.spyOn(api.builderApi, 'listAmenities').mockResolvedValue([])

    render(
      <MemoryRouter initialEntries={['/buildings/1/edit']}>
        <Routes>
          <Route path="/buildings/:buildingId/edit" element={<BuildingEditPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Estrutura' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '1. Dados básicos' })).toBeEnabled()
    })
  })

  it('sends a subdivision edit to the subdivision wizard', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      id: 'lot-1',
      slug: 'loteamento-das-palmeiras',
      name: 'Loteamento das Palmeiras',
      form: 'subdivision',
      description: null,
      city: 'Campinas',
      state: 'SP',
      published: true,
      wizard_completed_at: '2026-12-01T00:00:00.000000Z',
      seo_title: null,
      seo_description: null,
      wizard_step: 1,
    })
    vi.spyOn(api.builderApi, 'getSubdivision').mockResolvedValue({
      building_id: 'lot-1',
      blocks: [],
    })
    vi.spyOn(api.builderApi, 'listBuildingMedia').mockResolvedValue([])

    render(
      <MemoryRouter initialEntries={['/buildings/lot-1/edit']}>
        <Routes>
          <Route path="/buildings/:buildingId/edit" element={<BuildingEditPage />} />
          <Route path="/buildings/:buildingId/subdivision" element={<SubdivisionPage />} />
          <Route path="/buildings/:buildingId/houses" element={<HouseAndLotPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Editar Loteamento das Palmeiras' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    expect(screen.getByLabelText('Previsão de entrega')).toBeInTheDocument()
  })

  it('sends a house-and-lot edit to the houses wizard', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      id: 'house-1',
      slug: 'casas-do-parque',
      name: 'Casas do Parque',
      form: 'semi_detached',
      description: null,
      city: 'Campinas',
      state: 'SP',
      published: true,
      wizard_completed_at: '2026-12-01T00:00:00.000000Z',
      seo_title: null,
      seo_description: null,
      wizard_step: 1,
    })
    vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'house-1',
      blocks: [],
    })
    vi.spyOn(api.builderApi, 'listBuildingMedia').mockResolvedValue([])

    render(
      <MemoryRouter initialEntries={['/buildings/house-1/edit']}>
        <Routes>
          <Route path="/buildings/:buildingId/edit" element={<BuildingEditPage />} />
          <Route path="/buildings/:buildingId/subdivision" element={<SubdivisionPage />} />
          <Route path="/buildings/:buildingId/houses" element={<HouseAndLotPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Editar Casas do Parque' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    expect(screen.getByLabelText('Previsão de entrega')).toBeInTheDocument()
  })

  it('sends a townhouse edit from the tower wizard to the townhouses screen', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      id: 'town-1',
      slug: 'vila-dos-sobrados',
      name: 'Vila dos Sobrados',
      form: 'townhouse',
      description: null,
      city: 'Campinas',
      state: 'SP',
      published: true,
      wizard_completed_at: '2026-12-01T00:00:00.000000Z',
      seo_title: null,
      seo_description: null,
      wizard_step: 1,
    })
    const getTownhouses = vi.spyOn(api.builderApi, 'getTownhouses').mockResolvedValue({
      building_id: 'town-1',
      blocks: [],
    })
    const getHouseAndLot = vi.spyOn(api.builderApi, 'getHouseAndLot').mockResolvedValue({
      building_id: 'town-1',
      blocks: [],
    })
    vi.spyOn(api.builderApi, 'listBuildingMedia').mockResolvedValue([])

    render(
      <MemoryRouter initialEntries={['/buildings/town-1/edit']}>
        <Routes>
          <Route path="/buildings/:buildingId/edit" element={<BuildingEditPage />} />
          <Route path="/buildings/:buildingId/townhouses" element={<HouseAndLotPage />} />
          <Route path="/buildings/:buildingId/houses" element={<HouseAndLotPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Editar Vila dos Sobrados' })).toBeInTheDocument()
    expect(getTownhouses).toHaveBeenCalledWith('town-1')
    expect(getHouseAndLot).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '1. Dados básicos' }))
    expect(screen.getByRole('heading', { name: 'Comece pelos sobrados' })).toBeInTheDocument()
  })

  it('sends a house edit to the house sheet', async () => {
    vi.spyOn(api.builderApi, 'getBuilding').mockResolvedValue({
      id: 'casa-1',
      slug: 'casa-do-lago',
      name: 'Casa do Lago',
      form: 'house',
      description: null,
      city: 'Campinas',
      state: 'SP',
      published: true,
      wizard_completed_at: '2026-12-01T00:00:00.000000Z',
      seo_title: null,
      seo_description: null,
      wizard_step: 2,
    })
    vi.spyOn(api.builderApi, 'getHouse').mockResolvedValue({
      building_id: 'casa-1',
      unit: null,
    })
    vi.spyOn(api.builderApi, 'listBuildingMedia').mockResolvedValue([])

    render(
      <MemoryRouter initialEntries={['/buildings/casa-1/edit']}>
        <Routes>
          <Route path="/buildings/:buildingId/edit" element={<BuildingEditPage />} />
          <Route path="/buildings/:buildingId/house" element={<HousePage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Editar Casa do Lago' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Terreno e casa' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /quadra/i })).not.toBeInTheDocument()
  })
})
