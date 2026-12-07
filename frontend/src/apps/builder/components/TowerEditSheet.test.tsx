import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TowerEditSheet } from '@/apps/builder/components/TowerEditSheet'
import * as api from '@/lib/api'
import type { Tower } from '@/lib/api'

function tower(overrides: Partial<Tower> = {}): Tower {
  return {
    id: 'tower-1',
    name: 'Torre A',
    sort_order: 0,
    delivery_month: null,
    ready_to_move: false,
    ...overrides,
  }
}

function switchInput(toggle: HTMLElement): HTMLInputElement {
  const checkbox =
    toggle.querySelector('input[type="checkbox"]') ?? toggle.parentElement?.querySelector('input[type="checkbox"]')

  if (!(checkbox instanceof HTMLInputElement)) {
    throw new Error('Switch sem input')
  }

  return checkbox
}

function renderSheet(current: Tower | null) {
  const onSaved = vi.fn()

  render(
    <TowerEditSheet
      buildingId="building-1"
      tower={current}
      open
      onOpenChange={() => {}}
      onSaved={onSaved}
    />,
  )

  return { onSaved }
}

describe('TowerEditSheet', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps pronto para morar off until a month is set and saves both', async () => {
    const user = userEvent.setup()
    const updateTower = vi.spyOn(api.builderApi, 'updateTower').mockResolvedValue(tower({
      delivery_month: '2027-06',
      ready_to_move: true,
      delivery_label: 'entregue em jun/2027',
    }))
    const { onSaved } = renderSheet(tower())

    expect(await screen.findByRole('heading', { name: 'Editar torre' })).toBeInTheDocument()
    const ready = screen.getByRole('switch', { name: 'Pronto para morar' })
    expect(ready).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('Informe o mês para marcar pronto para morar.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Previsão de entrega'), { target: { value: '2027-06' } })

    expect(screen.queryByText('Informe o mês para marcar pronto para morar.')).not.toBeInTheDocument()
    expect(ready).not.toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(switchInput(ready))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(updateTower).toHaveBeenCalledWith('building-1', 'tower-1', {
      name: 'Torre A',
      sort_order: 0,
      delivery_month: '2027-06',
      ready_to_move: true,
    }))
    expect(onSaved).toHaveBeenCalled()
  })

  it('sends a null month when the delivery is cleared', async () => {
    const user = userEvent.setup()
    const updateTower = vi.spyOn(api.builderApi, 'updateTower').mockResolvedValue(tower())
    renderSheet(tower({ delivery_month: '2027-06', ready_to_move: true }))

    fireEvent.change(await screen.findByLabelText('Previsão de entrega'), { target: { value: '' } })
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(updateTower).toHaveBeenCalledWith('building-1', 'tower-1', expect.objectContaining({
      delivery_month: null,
      ready_to_move: false,
    })))
  })
})
