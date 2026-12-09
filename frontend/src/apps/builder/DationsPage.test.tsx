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
    listDations.mockResolvedValue([house])
    deleteDation.mockResolvedValue(undefined)
  })

  it('searches the API with q', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText(house.label)).toBeInTheDocument()

    await user.type(screen.getByLabelText('Buscar por endereço'), 'Santo Antão')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() => {
      expect(listDations).toHaveBeenCalledWith('Santo Antão')
    })
  })

  it('deletes the row after confirmation', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: `Excluir ${house.label}` }))
    await user.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

    await waitFor(() => {
      expect(deleteDation).toHaveBeenCalledWith(house.id)
    })
    expect(screen.queryByText(house.label)).not.toBeInTheDocument()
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
