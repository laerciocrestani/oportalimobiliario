import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DationFormPage } from '@/apps/builder/DationFormPage'
import type { Dation, DationMedia } from '@/lib/api'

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

const photo: DationMedia = {
  id: 1,
  original_name: 'fachada.jpg',
  mime_type: 'image/jpeg',
  size_bytes: 1400,
  sort_order: 0,
}

const { getDation, createDation, updateDation, lookupCep, publishDation, unpublishDation, deleteDation } = vi.hoisted(() => ({
  getDation: vi.fn(),
  createDation: vi.fn(),
  updateDation: vi.fn(),
  lookupCep: vi.fn(),
  publishDation: vi.fn(),
  unpublishDation: vi.fn(),
  deleteDation: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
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
    publishDation,
    unpublishDation,
    deleteDation,
  },
}))

function renderForm(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dations/new" element={<DationFormPage />} />
        <Route path="/dations/:id" element={<DationFormPage />} />
        <Route path="/dations" element={<p>Lista de dações</p>} />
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
    publishDation.mockReset()
    unpublishDation.mockReset()
    deleteDation.mockReset()
    vi.mocked(toast.success).mockReset()
    vi.mocked(toast.error).mockReset()
    deleteDation.mockResolvedValue(undefined)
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

  it('shows draft when the server unpublishes on save', async () => {
    const user = userEvent.setup()
    getDation.mockResolvedValue({ ...existing, status: 'published', media: [photo] })
    updateDation.mockResolvedValue({ ...existing, status: 'draft', media: [photo] })
    renderForm('/dations/dation-1')

    expect(await screen.findByRole('button', { name: 'Voltar para rascunho' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Rascunho')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voltar para rascunho' })).not.toBeInTheDocument()
  })

  it('keeps publish from calling the API without a photo or a complete address', async () => {
    const draft = renderForm('/dations/dation-1')

    expect(await screen.findByDisplayValue('Rua Santo Antão')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    expect(screen.getByText('Inclua ao menos uma foto para publicar.')).toBeInTheDocument()
    expect(publishDation).not.toHaveBeenCalled()

    draft.unmount()

    getDation.mockResolvedValue({ ...existing, street: '', media: [photo] })
    renderForm('/dations/dation-1')

    expect(await screen.findByText('Informe o endereço completo para publicar.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    expect(publishDation).not.toHaveBeenCalled()
  })

  it('publishes when the address is complete and there is a photo, and shows a server 422', async () => {
    const user = userEvent.setup()
    getDation.mockResolvedValue({ ...existing, media: [photo] })
    publishDation.mockRejectedValueOnce({
      status: 422,
      message: 'The given data was invalid.',
      errors: { address: ['Informe o endereço completo para publicar.'] },
    })
    renderForm('/dations/dation-1')

    const publish = await screen.findByRole('button', { name: 'Publicar' })
    await screen.findByDisplayValue('Rua Santo Antão')
    expect(publish).toBeEnabled()

    await user.click(publish)

    expect(await screen.findByRole('alert')).toHaveTextContent('Informe o endereço completo para publicar.')
    expect(screen.getByText('Rascunho')).toBeInTheDocument()
    expect(updateDation).toHaveBeenCalledWith('dation-1', expect.objectContaining({
      street: 'Rua Santo Antão',
    }))
    expect(updateDation.mock.invocationCallOrder[0]).toBeLessThan(publishDation.mock.invocationCallOrder[0])
    expect(publishDation).toHaveBeenCalledWith('dation-1')

    publishDation.mockResolvedValueOnce({
      ...existing,
      media: [photo],
      status: 'published',
      published_at: '2026-12-09T12:00:00.000Z',
    })
    await user.click(screen.getByRole('button', { name: 'Publicar' }))

    expect(await screen.findByText('Publicado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publicar' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Voltar para rascunho' })).toBeInTheDocument()
  })

  it('returns a published ficha to draft', async () => {
    const user = userEvent.setup()
    getDation.mockResolvedValue({
      ...existing,
      status: 'published',
      published_at: '2026-12-09T12:00:00.000Z',
      media: [photo],
    })
    unpublishDation.mockResolvedValue({ ...existing, status: 'draft', media: [photo] })
    renderForm('/dations/dation-1')

    await user.click(await screen.findByRole('button', { name: 'Voltar para rascunho' }))

    await waitFor(() => {
      expect(unpublishDation).toHaveBeenCalledWith('dation-1')
    })
    expect(await screen.findByText('Rascunho')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voltar para rascunho' })).not.toBeInTheDocument()
    expect(publishDation).not.toHaveBeenCalled()
  })

  it('hides delete on a new ficha', () => {
    renderForm('/dations/new')

    expect(screen.queryByRole('button', { name: 'Excluir' })).not.toBeInTheDocument()
  })

  it('deletes an existing ficha after confirmation and returns to the list', async () => {
    const user = userEvent.setup()
    renderForm('/dations/dation-1')

    await screen.findByDisplayValue('Rua Santo Antão')
    await user.click(screen.getByRole('button', { name: 'Excluir' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

    expect(await screen.findByText('Lista de dações')).toBeInTheDocument()
    expect(deleteDation).toHaveBeenCalledWith('dation-1')
    expect(toast.success).toHaveBeenCalledWith('Ficha excluída.')
  })

  it('stays on the ficha when delete fails', async () => {
    const user = userEvent.setup()
    deleteDation.mockRejectedValue(new Error('falhou'))
    renderForm('/dations/dation-1')

    await screen.findByDisplayValue('Rua Santo Antão')
    await user.click(screen.getByRole('button', { name: 'Excluir' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível excluir a ficha.')
    expect(toast.error).toHaveBeenCalledWith('Não foi possível excluir a ficha.')
    expect(screen.getByLabelText('Logradouro')).toBeInTheDocument()
    expect(screen.queryByText('Lista de dações')).not.toBeInTheDocument()
  })

  it('does not delete when the confirmation is cancelled', async () => {
    const user = userEvent.setup()
    renderForm('/dations/dation-1')

    await screen.findByDisplayValue('Rua Santo Antão')
    await user.click(screen.getByRole('button', { name: 'Excluir' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(deleteDation).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Logradouro')).toBeInTheDocument()
  })
})
