import { describe, expect, it } from 'vitest'
import { emptyDationGeneralFields, generalPayload } from '@/apps/builder/components/dation-form/DationFormProvider'

function priceOf(value: string): number | string | null | undefined {
  return generalPayload({ ...emptyDationGeneralFields, price_brl: value }).price_brl
}

describe('parseBrlPrice', () => {
  it.each([
    ['1.000,50', 1000.5],
    ['1.234.567', 1234567],
    ['1000,5', 1000.5],
    ['', null],
    ['   ', null],
    ['200000.00', 200000],
  ])('reads %j as %s', (input, expected) => {
    expect(priceOf(input)).toBe(expected)
  })
})
