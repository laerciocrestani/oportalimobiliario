export const FLOOR_STOCK_TONES = {
  hall: 'bg-amber-100 dark:bg-amber-950/40',
  residential: 'bg-[#e4efe0] dark:bg-[#1c2b1e]',
  commercial: 'bg-orange-100 dark:bg-orange-950/35',
  garage: 'bg-sky-100 dark:bg-sky-950/40',
  basement: 'bg-violet-100 dark:bg-violet-950/40',
} as const

export type FloorStockTone = keyof typeof FLOOR_STOCK_TONES

export function floorStockTone(kind: string | null | undefined, floor: number | null | undefined): FloorStockTone {
  if (kind === 'garage' || (floor != null && floor < 0)) {
    return floor != null && floor < 0 ? 'basement' : 'garage'
  }

  if (kind === 'hall' || kind === 'commercial' || kind === 'residential') {
    return kind
  }

  return 'residential'
}

export function floorStockBadgeLabel(floor: number | null | undefined, kind: string | null | undefined): string {
  if (floor == null) {
    return kind === 'garage' ? 'Garagem' : 'Sem andar'
  }

  if (floor < 0) {
    return `Subsolo ${Math.abs(floor)}`
  }

  if (floor === 0) {
    return 'Térreo'
  }

  return `${floor}º pavimento`
}

export function floorStockUnitCountLabel(
  total: number,
  sellable: number,
  garage: boolean,
): string {
  const noun = garage
    ? total === 1
      ? 'vaga'
      : 'vagas'
    : total === 1
      ? 'unidade'
      : 'unidades'

  if (sellable === total) {
    return `${total} ${noun}`
  }

  return `${total}/${sellable} ${noun}`
}
