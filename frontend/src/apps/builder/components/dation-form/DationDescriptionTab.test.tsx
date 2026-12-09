import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DationFormPage } from '@/apps/builder/DationFormPage'

const { createDation, getDation } = vi.hoisted(() => ({
  createDation: vi.fn(),
  getDation: vi.fn(),
}))

vi.mock('@/apps/builder/components/BuilderDashboardShell', () => ({
  BuilderDashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/lib/api', () => ({
  builderApi: {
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

describe('DationDescriptionTab', () => {
  beforeEach(() => {
    createDation.mockReset()
    getDation.mockReset()
    createDation.mockResolvedValue({ id: 'created' })
    getDation.mockResolvedValue({ id: 'created', description: null, amenity_ids: [], media: [] })
  })

  it('sends an empty or filled description', async () => {
    const user = userEvent.setup()
    const view = renderForm()

    await user.click(screen.getByRole('button', { name: 'Descrição' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(createDation).toHaveBeenCalledWith(expect.objectContaining({ description: null }))
    })

    view.unmount()
    renderForm()

    await user.click(screen.getByRole('button', { name: 'Descrição' }))
    await user.type(screen.getByLabelText('Descritivo'), 'Casa com quintal')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => {
      expect(createDation).toHaveBeenCalledWith(expect.objectContaining({ description: 'Casa com quintal' }))
    })
  })

  it('does not offer generated text', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByRole('button', { name: 'Descrição' }))

    expect(screen.getByLabelText('Descritivo')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /gerar/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/inteligência artificial/i)).not.toBeInTheDocument()
  })
})
