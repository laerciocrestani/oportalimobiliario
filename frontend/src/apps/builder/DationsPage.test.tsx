import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DationsPage } from '@/apps/builder/DationsPage'
import type { DationListItem } from '@/lib/api'

const house: DationListItem = {
  id: 'dation-1',
  label: 'Casa no bairro Santo Antão em Bento Gonçalves',
  kind: 'house',
  price_brl: '200000.00',
  status: 'draft',
  city: 'Bento Gonçalves',
  neighborhood: 'Santo Antão',
  updated_at: '2026-12-08T21:00:00.000Z',
}

const { listDations, deleteDation } = vi.hoisted(() => ({
  listDations: vi.fn(),
  deleteDation: vi.fn(),
}))

vi.mock('@/apps/builder/components/BuilderDashboardShell', () => ({
  BuilderDashboardShell: ({
    children,
    title,
    actions,
  }: {
    children: React.ReactNode
    title: string
    actions?: React.ReactNode
  }) => (
    <div>
      <h1>{title}</h1>
      {actions}
      {children}
    </div>
  ),
}))

vi.mock('@/lib/api', () => ({
  builderApi: {
    listDations,
    deleteDation,
  },
}))

function renderPage() {
  return render(
    <MemoryRouter>
      <DationsPage />
    </MemoryRouter>,
  )
}

describe('DationsPage', () => {
  beforeEach(() => {
    listDations.mockReset()
    deleteDation.mockReset()
    listDations.mockResolvedValue({
      data: [house],
      current_page: 1,
      last_page: 1,
    })
    deleteDation.mockResolvedValue(undefined)
  })

  it('searches the API with q', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(house.label)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Próxima' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Buscar por endereço'), 'Santo Antão')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() => {
      expect(listDations).toHaveBeenCalledWith({ q: 'Santo Antão', page: 1 })
    })
  })

  it('loads the next page and sends the submitted address filter', async () => {
    const user = userEvent.setup()
    const second: DationListItem = {
      ...house,
      id: 'dation-2',
      label: 'Apartamento em Garibaldi',
      city: 'Garibaldi',
      neighborhood: null,
    }
    listDations.mockImplementation(async (params?: { q?: string; page?: number }) => {
      if (params?.page === 2) {
        return { data: [second], current_page: 2, last_page: 2 }
      }

      return { data: [house], current_page: 1, last_page: 2 }
    })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Próxima' }))

    expect(await screen.findByText(second.label)).toBeInTheDocument()
    expect(listDations).toHaveBeenCalledWith({ q: undefined, page: 2 })

    await user.type(screen.getByLabelText('Buscar por endereço'), 'Garibaldi')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() => {
      expect(listDations).toHaveBeenCalledWith({ q: 'Garibaldi', page: 1 })
    })
  })

  it('deletes the row after confirmation', async () => {
    const user = userEvent.setup()
    deleteDation.mockImplementation(async () => {
      listDations.mockResolvedValue({
        data: [],
        current_page: 1,
        last_page: 1,
      })
    })
    renderPage()

    await user.click(await screen.findByRole('button', { name: `Excluir ${house.label}` }))
    await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

    await waitFor(() => {
      expect(deleteDation).toHaveBeenCalledWith(house.id)
    })
    expect(await screen.findByText('Nenhuma dação encontrada.')).toBeInTheDocument()
  })

  it('keeps the row when the confirmation is cancelled', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: `Excluir ${house.label}` }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(deleteDation).not.toHaveBeenCalled()
    expect(screen.getByText(house.label)).toBeInTheDocument()
  })
})
