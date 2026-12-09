import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DationFormPage } from '@/apps/builder/DationFormPage'
import type { Dation } from '@/lib/api'

const createdId = 'dation-created'

const existing = {
  id: 'dation-1',
  label: 'Casa no bairro Santo Antão em Bento Gonçalves',
  kind: 'house',
  price_brl: '200000.00',
  status: 'draft',
  city: 'Bento Gonçalves',
  neighborhood: 'Santo Antão',
  updated_at: '2026-12-08T21:00:00.000Z',
  zip: '95700000',
  street: 'Rua Santo Antão',
  number: '100',
  complement: null,
  state: 'RS',
  occupancy: null,
  encumbrance: null,
  encumbrance_notes: null,
  registry_number: null,
  previous_owner_name: null,
  previous_owner_cpf: null,
  land_area_m2: null,
  built_area_m2: null,
  private_area_m2: null,
  topography: null,
  walled: null,
  bedrooms: null,
  suites: null,
  bathrooms: null,
  parking_spaces: null,
  floor_number: null,
  condominium_name: null,
  description: null,
  amenity_ids: [],
  published_at: null,
  media: [],
} satisfies Dation

const { getDation, createDation, updateDation, lookupCep } = vi.hoisted(() => ({
  getDation: vi.fn(),
  createDation: vi.fn(),
  updateDation: vi.fn(),
  lookupCep: vi.fn(),
}))

vi.mock('@/apps/builder/components/BuilderDashboardShell', () => ({
  BuilderDashboardShell: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}))

vi.mock('@/lib/api', () => ({
  builderApi: {
    getDation,
    createDation,
    updateDation,
    lookupCep,
  },
}))

function renderForm(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dations/new" element={<DationFormPage />} />
        <Route path="/dations/:id" element={<DationFormPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('DationFormPage', () => {
  beforeEach(() => {
    getDation.mockReset()
    createDation.mockReset()
    updateDation.mockReset()
    lookupCep.mockReset()
    getDation.mockResolvedValue(existing)
    createDation.mockResolvedValue({ ...existing, id: createdId })
    updateDation.mockResolvedValue(existing)
    lookupCep.mockResolvedValue({
      zip: '01310100',
      street: 'Avenida Paulista',
      neighborhood: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP',
      complement: '',
    })
  })

  it('renders the four tabs on new and edit and opens photos without the general step', async () => {
    const user = userEvent.setup()
    const created = renderForm('/dations/new')

    expect(screen.getByRole('button', { name: 'Geral' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Características' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Descrição' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Fotos' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Fotos' }))

    expect(screen.getByRole('heading', { name: 'Fotos' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Logradouro')).not.toBeInTheDocument()
    expect(createDation).not.toHaveBeenCalled()

    created.unmount()
    renderForm('/dations/dation-1')

    expect(await screen.findByRole('button', { name: 'Fotos' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Geral' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Características' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Descrição' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Fotos' }))

    expect(screen.getByRole('heading', { name: 'Fotos' })).toBeInTheDocument()
  })

  it('fills the address from the CEP and keeps the street editable', async () => {
    const user = userEvent.setup()
    renderForm('/dations/new')

    await user.type(screen.getByLabelText('CEP'), '01310100')
    await user.click(screen.getByRole('button', { name: 'Buscar CEP' }))

    await waitFor(() => {
      expect(lookupCep).toHaveBeenCalledWith('01310100')
    })
    expect(screen.getByLabelText('Logradouro')).toHaveValue('Avenida Paulista')
    expect(screen.getByLabelText('Bairro')).toHaveValue('Bela Vista')
    expect(screen.getByLabelText('Cidade')).toHaveValue('São Paulo')
    expect(screen.getByLabelText('UF')).toHaveValue('SP')

    await user.clear(screen.getByLabelText('Logradouro'))
    await user.type(screen.getByLabelText('Logradouro'), 'Rua Editada')

    expect(screen.getByLabelText('Logradouro')).toHaveValue('Rua Editada')
  })

  it('creates an incomplete ficha and opens it', async () => {
    const user = userEvent.setup()
    renderForm('/dations/new')

    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(createDation).toHaveBeenCalledWith(expect.objectContaining({
        kind: null,
        street: null,
        price_brl: null,
      }))
    })
    expect(updateDation).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(getDation).toHaveBeenCalledWith(createdId)
    })
    expect(await screen.findByDisplayValue('Rua Santo Antão')).toBeInTheDocument()
  })

  it('patches the ficha on edit', async () => {
    const user = userEvent.setup()
    renderForm('/dations/dation-1')

    const street = await screen.findByLabelText('Logradouro')
    await user.clear(street)
    await user.type(street, 'Rua Nova')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(updateDation).toHaveBeenCalledWith('dation-1', expect.objectContaining({
        street: 'Rua Nova',
      }))
    })
    expect(createDation).not.toHaveBeenCalled()
  })
})
