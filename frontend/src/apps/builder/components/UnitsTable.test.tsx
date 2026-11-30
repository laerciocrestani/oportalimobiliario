import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { UnitsTable } from '@/apps/builder/components/UnitsTable'
import type { Unit } from '@/lib/api'

const units: Unit[] = [
  {
    id: 'u-201',
    code: '201',
    floor: 2,
    floor_kind: 'residential',
    status: 'available',
    price: '489840.00',
    price_competence: '2026-02-01',
    area_m2: '72.50',
    private_area_m2: '72.50',
    bedrooms: 2,
    tower: { id: 't1', name: 'Torre A', sort_order: 0 },
    tower_id: 't1',
  },
  {
    id: 'u-202',
    code: '202',
    floor: 2,
    floor_kind: 'residential',
    status: 'sold',
    price: '498004.00',
    price_competence: '2026-02-01',
    area_m2: '85.00',
    private_area_m2: '85.00',
    bedrooms: 3,
    tower: { id: 't1', name: 'Torre A', sort_order: 0 },
    tower_id: 't1',
  },
  {
    id: 'u-s1',
    code: 'S1-01',
    floor: -1,
    floor_kind: 'garage',
    status: 'available',
    price: '32656.00',
    area_m2: '12.50',
    private_area_m2: '12.50',
    is_garage: true,
    tower: { id: 't1', name: 'Torre A', sort_order: 0 },
    tower_id: 't1',
  },
] as Unit[]

describe('UnitsTable', () => {
  it('shows floor rows and opens unit cards like the broker profile', async () => {
    const user = userEvent.setup()
    const onUnitSelect = vi.fn()

    render(
      <UnitsTable
        units={units}
        towers={[{ id: 't1', name: 'Torre A', sort_order: 0 }]}
        priceMode="incc"
        onUnitSelect={onUnitSelect}
      />,
    )

    expect(screen.getByRole('button', { name: /2º andar/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Subsolo 1/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /2º andar/i }).closest('[data-floor-tone]')).toHaveTextContent(
      '2º pavimento',
    )
    expect(screen.getByRole('button', { name: /Subsolo 1/i }).closest('[data-floor-tone]')).toHaveTextContent(
      'Garagem',
    )
    expect(screen.queryByRole('columnheader', { name: 'Código' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /2º andar/i }))

    expect(screen.getByText('201')).toBeInTheDocument()
    expect(screen.getByText('202')).toBeInTheDocument()
    expect(screen.getByText('Vendido')).toBeInTheDocument()
    expect(screen.getByLabelText('2 dorms')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Abrir' })).toHaveLength(2)

    await user.click(screen.getAllByRole('button', { name: 'Abrir' })[0])
    expect(onUnitSelect).toHaveBeenCalledWith(expect.objectContaining({ code: '201' }))
  })
})
