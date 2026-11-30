import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FloorRangeSpecs } from '@/components/FloorRangeSpecs'
import type { Unit } from '@/lib/api'

function unit(partial: Partial<Unit> & Pick<Unit, 'id' | 'code'>): Unit {
  return {
    floor: 4,
    area_m2: null,
    price: null,
    status: 'available',
    ...partial,
  }
}

describe('FloorRangeSpecs', () => {
  it('shows price, area, bedrooms and bathrooms as a range with separators', () => {
    const { container } = render(
      <FloorRangeSpecs
        units={[
          unit({ id: '1', code: '401', price: '1231232', private_area_m2: '34', bedrooms: 1, bathrooms: 2 }),
          unit({ id: '2', code: '402', price: '2131232', area_m2: '322', bedrooms: 2, bathrooms: 3 }),
        ]}
      />,
    )

    expect(screen.getByText(/R\$\s*1\.231\.232,00 até R\$\s*2\.131\.232,00/)).toBeInTheDocument()
    expect(screen.getByText('34,00 a 322,00 m²')).toBeInTheDocument()
    expect(screen.getByLabelText('1 a 2 dormitórios')).toBeInTheDocument()
    expect(screen.getByLabelText('2 a 3 banheiros')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="separator"]')).toHaveLength(3)
  })

  it('collapses a single value and skips missing specs', () => {
    const { container } = render(
      <FloorRangeSpecs
        units={[unit({ id: '1', code: 'V01', price: '45000', private_area_m2: '12.5' })]}
      />,
    )

    expect(screen.getByText(/R\$\s*45\.000,00/)).toBeInTheDocument()
    expect(screen.getByText('12,50 m²')).toBeInTheDocument()
    expect(screen.queryByLabelText(/dormit/)).not.toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="separator"]')).toHaveLength(1)
  })
})
