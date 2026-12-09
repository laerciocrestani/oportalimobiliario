import type { Building, BuildingFormKind, CountRange } from '@/lib/api'

export const buildingFormLabels: Record<BuildingFormKind, string> = {
  vertical: 'Edifício',
  subdivision: 'Loteamento',
  house: 'Casa',
  townhouse: 'Sobrados',
  semi_detached: 'Geminados',
}

const newBuildingPaths: Record<BuildingFormKind, string> = {
  vertical: '/buildings/new',
  subdivision: '/buildings/new/subdivision',
  house: '/buildings/new/house',
  townhouse: '/buildings/new/townhouses',
  semi_detached: '/buildings/new/houses',
}

export function newBuildingPath(form: BuildingFormKind): string {
  return newBuildingPaths[form]
}

/** Rótulo comercial da forma. Edifício e loteamento não entram nessa leitura. */
export function commercialFormLabel(form: BuildingFormKind | null | undefined): string | null {
  if (form === 'house' || form === 'townhouse' || form === 'semi_detached') {
    return buildingFormLabels[form]
  }

  return null
}

export function buildingEditorPath(building: Pick<Building, 'id' | 'form'>): string {
  if (building.form === 'subdivision') {
    return `/buildings/${building.id}/subdivision`
  }

  if (building.form === 'semi_detached') {
    return `/buildings/${building.id}/houses`
  }

  if (building.form === 'house') {
    return `/buildings/${building.id}/house`
  }

  if (building.form === 'townhouse') {
    return `/buildings/${building.id}/townhouses`
  }

  return `/buildings/${building.id}/edit`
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

export type ListingStatus = 'published' | 'draft' | 'inactive'

export function listingStatus(building: Pick<Building, 'published' | 'deactivated_at'>): ListingStatus {
  if (building.deactivated_at) return 'inactive'
  if (building.published) return 'published'

  return 'draft'
}

export function listingSubmitLabel(status: ListingStatus): string {
  if (status === 'draft') return 'Salvar rascunho'
  if (status === 'inactive') return 'Inativar'

  return 'Publicar'
}

export function listingUpdate(status: ListingStatus): { published: boolean; deactivated: boolean } {
  return {
    published: status === 'published',
    deactivated: status === 'inactive',
  }
}

export function formatBuildingAddress(building: Building): string {
  const street = [building.street, building.number].filter(Boolean).join(', ')
  const cityState = [building.city, building.state].filter(Boolean).join(' / ')

  return [street, building.neighborhood, cityState].filter(Boolean).join(' · ')
}

export function priceModeLabel(mode: Building['price_mode']): string {
  return mode === 'fixed' ? 'Valor fixo' : 'Correção pelo INCC'
}

export function countPhrase(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

export function rangePhrase(range: CountRange | null | undefined, singular: string, plural: string): string {
  if (!range) return '—'

  const noun = range.max === 1 ? singular : plural
  return `${formatCountRange(range)} ${noun}`
}

export function floorsConfigured(range: CountRange | null | undefined): boolean {
  return range != null && (range.min > 0 || range.max > 0)
}
