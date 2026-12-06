import type { Building, BuildingFormKind, CountRange } from '@/lib/api'

export const buildingFormLabels: Record<BuildingFormKind, string> = {
  vertical: 'Edifício',
  subdivision: 'Loteamento',
  house_and_lot: 'Geminados',
}

export const buildingCategoryLabels: Record<NonNullable<Building['category']>, string> = {
  residential: 'Residencial',
  commercial: 'Comercial',
  mixed: 'Misto',
}

const wholeReais = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
})

export function formatCountRange(range: CountRange): string {
  return range.min === range.max ? String(range.min) : `${range.min} a ${range.max}`
}

export function formatPriceRange(min: string | null, max: string | null): string {
  if (min == null || max == null) {
    return 'Sem preço'
  }

  const low = wholeReais.format(Number(min))
  const high = wholeReais.format(Number(max))

  return low === high ? low : `${low} a ${high}`
}

export function formatBuildingAddress(building: Building): string {
  const street = [building.street, building.number].filter(Boolean).join(', ')
  const cityState = [building.city, building.state].filter(Boolean).join(' / ')

  return [street, building.neighborhood, cityState].filter(Boolean).join(' · ')
}
