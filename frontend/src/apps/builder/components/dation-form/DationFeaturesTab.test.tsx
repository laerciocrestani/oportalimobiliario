import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DationFormPage } from '@/apps/builder/DationFormPage'

const amenities = [
  { id: 1, slug: 'piscina', name: 'Piscina', active: true },
  { id: 2, slug: 'churrasqueira', name: 'Churrasqueira', active: true },
]

const { listAmenities, createDation, getDation } = vi.hoisted(() => ({
  listAmenities: vi.fn(),
  createDation: vi.fn(),
  getDation: vi.fn(),
}))

vi.mock('@/apps/builder/components/BuilderDashboardShell', () => ({
  BuilderDashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/lib/api', () => ({
  builderApi: {
    listAmenities,
    createDation,
    getDation,
    updateDation: vi.fn(),
    lookupCep: vi.fn(),
  },
}))

function renderForm() {
  return render(
    <MemoryRouter initialEntries={['/dations/new']}>
      <Routes>
        <Route path="/dations/new" element={<DationFormPage />} />
        <Route path="/dations/:id" element={<DationFormPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

async function chooseKind(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.selectOptions(screen.getByLabelText('Tipo'), label)
  await user.click(screen.getByRole('button', { name: 'Características' }))
}

describe('DationFeaturesTab', () => {
  beforeEach(() => {
    listAmenities.mockReset()
    createDation.mockReset()
    getDation.mockReset()
    listAmenities.mockResolvedValue(amenities)
    createDation.mockResolvedValue({ id: 'created' })
    getDation.mockResolvedValue({ id: 'created', amenity_ids: [], media: [] })
  })

  it('shows the fields of land, house and apartment', async () => {
    const user = userEvent.setup()
    renderForm()

    await chooseKind(user, 'land')
    expect(screen.getByLabelText('Área total')).toBeInTheDocument()
    expect(screen.getByLabelText('Topografia')).toBeInTheDocument()
    expect(screen.getByLabelText('Murado')).toBeInTheDocument()
    expect(screen.queryByLabelText('Área privativa')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Dormitórios')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Geral' }))
    await chooseKind(user, 'house')
    expect(screen.getByLabelText('Área do terreno')).toBeInTheDocument()
    expect(screen.getByLabelText('Área construída')).toBeInTheDocument()
    expect(screen.getByLabelText('Dormitórios')).toBeInTheDocument()
    expect(screen.getByLabelText('Suítes')).toBeInTheDocument()
    expect(screen.getByLabelText('Banheiros')).toBeInTheDocument()
    expect(screen.getByLabelText('Vagas')).toBeInTheDocument()
    expect(screen.queryByLabelText('Topografia')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Murado')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Condomínio')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Geral' }))
    await chooseKind(user, 'apartment')
    expect(screen.getByLabelText('Área privativa')).toBeInTheDocument()
    expect(screen.getByLabelText('Dormitórios')).toBeInTheDocument()
    expect(screen.getByLabelText('Suítes')).toBeInTheDocument()
    expect(screen.getByLabelText('Banheiros')).toBeInTheDocument()
    expect(screen.getByLabelText('Vagas')).toBeInTheDocument()
    expect(screen.getByLabelText('Andar')).toBeInTheDocument()
    expect(screen.getByLabelText('Condomínio')).toBeInTheDocument()
    expect(screen.queryByLabelText('Área do terreno')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Área construída')).not.toBeInTheDocument()
  })

  it('lists every amenity from the catalog for any kind', async () => {
    const user = userEvent.setup()
    renderForm()

    await chooseKind(user, 'land')
    expect(await screen.findByRole('checkbox', { name: 'Piscina' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Churrasqueira' })).toBeInTheDocument()
    expect(listAmenities).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Geral' }))
    await chooseKind(user, 'apartment')
    expect(screen.getByRole('checkbox', { name: 'Piscina' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Churrasqueira' })).toBeInTheDocument()
  })

  it('drops apartment numbers from the payload when the kind becomes land', async () => {
    const user = userEvent.setup()
    renderForm()

    await chooseKind(user, 'apartment')
    await user.type(screen.getByLabelText('Área privativa'), '70')
    await user.type(screen.getByLabelText('Andar'), '3')
    await user.type(screen.getByLabelText('Condomínio'), 'Solar')
    await user.click(screen.getByRole('button', { name: 'Geral' }))
    await user.selectOptions(screen.getByLabelText('Tipo'), 'land')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(createDation).toHaveBeenCalled()
    })

    const payload = createDation.mock.calls[0][0] as Record<string, unknown>
    expect(payload.kind).toBe('land')
    expect(payload).not.toHaveProperty('private_area_m2')
    expect(payload).not.toHaveProperty('floor_number')
    expect(payload).not.toHaveProperty('condominium_name')
  })
})
