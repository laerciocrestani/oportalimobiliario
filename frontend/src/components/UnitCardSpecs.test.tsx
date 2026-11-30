import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { UnitCardSpecs } from '@/components/UnitCardSpecs'

describe('UnitCardSpecs', () => {
  it('renders area, bedrooms and bathrooms with separators', () => {
    const { container } = render(<UnitCardSpecs areaM2="82" bedrooms={2} bathrooms={1} />)

    expect(screen.getByText('82,00 m²')).toBeInTheDocument()
    expect(screen.getByLabelText('2 dorms')).toBeInTheDocument()
    expect(screen.getByLabelText('1 banheiro')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="separator"]')).toHaveLength(2)
  })

  it('omits empty counts and returns null without specs', () => {
    const { container, rerender } = render(<UnitCardSpecs areaM2="" bedrooms={0} bathrooms={null} />)

    expect(container).toBeEmptyDOMElement()

    rerender(<UnitCardSpecs areaM2="12.5" />)

    expect(screen.getByText('12,50 m²')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="separator"]')).toHaveLength(0)
  })
})
