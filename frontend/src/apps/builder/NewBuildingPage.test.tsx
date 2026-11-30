import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NewBuildingPage } from '@/apps/builder/NewBuildingPage'
import * as api from '@/lib/api'

describe('NewBuildingPage', () => {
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
    vi.spyOn(api.builderApi, 'listAmenities').mockResolvedValue([])
  })

  it('offers the building form and keeps the tower wizard for an edifício', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/buildings/new']}>
        <Routes>
          <Route path="/buildings/new" element={<NewBuildingPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Edifício' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Loteamento' })).toHaveAttribute('href', '/buildings/new/subdivision')
    expect(screen.getByRole('link', { name: 'Casas com terreno' })).toHaveAttribute('href', '/buildings/new/houses')
    expect(screen.getByText('A casa e o terreno são vendidos juntos.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edifício' }))

    expect(await screen.findByRole('button', { name: '1. Dados básicos' })).toBeInTheDocument()
  })
})
