import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DationFormPage } from '@/apps/builder/DationFormPage'
import type { DationMedia } from '@/lib/api'

const fundos: DationMedia = {
  id: 10,
  original_name: 'fundos.jpg',
  mime_type: 'image/jpeg',
  size_bytes: 1200,
  sort_order: 0,
}

const fachada: DationMedia = {
  id: 11,
  original_name: 'fachada.jpg',
  mime_type: 'image/jpeg',
  size_bytes: 1400,
  sort_order: 1,
}

const { uploadDationMedia, reorderDationMedia, deleteDationMedia, getDation } = vi.hoisted(() => ({
  uploadDationMedia: vi.fn(),
  reorderDationMedia: vi.fn(),
  deleteDationMedia: vi.fn(),
  getDation: vi.fn(),
}))

vi.mock('@/apps/builder/components/BuilderDashboardShell', () => ({
  BuilderDashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/lib/api', () => ({
  builderApi: {
    uploadDationMedia,
    reorderDationMedia,
    deleteDationMedia,
    getDation,
    createDation: vi.fn(),
    updateDation: vi.fn(),
    lookupCep: vi.fn(),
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

describe('DationPhotosTab', () => {
  beforeEach(() => {
    uploadDationMedia.mockReset()
    reorderDationMedia.mockReset()
    deleteDationMedia.mockReset()
    getDation.mockReset()
    uploadDationMedia.mockResolvedValue(fachada)
    reorderDationMedia.mockResolvedValue([
      { ...fachada, sort_order: 0 },
      { ...fundos, sort_order: 1 },
    ])
    deleteDationMedia.mockResolvedValue(undefined)
    getDation.mockResolvedValue({
      id: 'dation-1',
      kind: null,
      price_brl: null,
      status: 'draft',
      label: 'Ficha',
      city: null,
      neighborhood: null,
      updated_at: '2026-12-08T21:00:00.000Z',
      zip: null,
      street: null,
      number: null,
      complement: null,
      state: null,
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
      media: [fundos],
    })
  })

  it('does not upload before the ficha exists', async () => {
    const user = userEvent.setup()
    renderForm('/dations/new')

    await user.click(screen.getByRole('button', { name: 'Fotos' }))
    expect(screen.getByText('Salve a ficha antes de enviar fotos.')).toBeInTheDocument()

    const file = new File(['foto'], 'fachada.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('Enviar foto'), file)

    expect(uploadDationMedia).not.toHaveBeenCalled()
  })

  it('uploads, reorders and marks the first photo as the cover', async () => {
    const user = userEvent.setup()
    renderForm('/dations/dation-1')

    await user.click(screen.getByRole('button', { name: 'Fotos' }))
    expect(await screen.findByText('fundos.jpg')).toBeInTheDocument()
    expect(screen.getByText('Capa').closest('li')).toHaveTextContent('fundos.jpg')

    const file = new File(['foto'], 'fachada.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('Enviar foto'), file)

    await waitFor(() => {
      expect(uploadDationMedia).toHaveBeenCalledWith('dation-1', file)
    })
    expect(screen.getByText('fachada.jpg')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mover fachada.jpg para cima' }))

    await waitFor(() => {
      expect(reorderDationMedia).toHaveBeenCalledWith('dation-1', [fachada.id, fundos.id])
    })
    expect(screen.getByText('Capa').closest('li')).toHaveTextContent('fachada.jpg')
  })

  it('deletes a photo', async () => {
    const user = userEvent.setup()
    renderForm('/dations/dation-1')

    await user.click(screen.getByRole('button', { name: 'Fotos' }))
    await user.click(await screen.findByRole('button', { name: 'Excluir fundos.jpg' }))

    await waitFor(() => {
      expect(deleteDationMedia).toHaveBeenCalledWith('dation-1', fundos.id)
    })
    expect(screen.queryByText('fundos.jpg')).not.toBeInTheDocument()
  })

  it('returns a published ficha to draft when the last photo is removed', async () => {
    const user = userEvent.setup()
    getDation.mockResolvedValue({
      id: 'dation-1',
      kind: 'house',
      price_brl: null,
      status: 'published',
      label: 'Ficha',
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
      published_at: '2026-12-09T12:00:00.000Z',
      media: [fundos],
    })
    renderForm('/dations/dation-1')

    expect(await screen.findByRole('button', { name: 'Voltar para rascunho' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Fotos' }))
    await user.click(await screen.findByRole('button', { name: 'Excluir fundos.jpg' }))

    expect(await screen.findByText('Rascunho')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voltar para rascunho' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    expect(screen.getByText('Inclua ao menos uma foto para publicar.')).toBeInTheDocument()
  })
})
