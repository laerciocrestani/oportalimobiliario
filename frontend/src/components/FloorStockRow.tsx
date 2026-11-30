import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { CarIcon, ChevronDownIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export const FLOOR_STOCK_TONES = {
  hall: 'bg-amber-100 dark:bg-amber-950/40',
  residential: 'bg-[#e4efe0] dark:bg-[#1c2b1e]',
  commercial: 'bg-orange-100 dark:bg-orange-950/35',
  garage: 'bg-sky-100 dark:bg-sky-950/40',
  basement: 'bg-violet-100 dark:bg-violet-950/40',
} as const

export type FloorStockTone = keyof typeof FLOOR_STOCK_TONES

const NOT_SELLABLE_SURFACE = 'bg-muted text-muted-foreground'

export function FloorStockRow({
  tone,
  notSellable = false,
  selected = false,
  expanded,
  unitsId,
  ariaLabel,
  icon: Icon,
  badgeLabel,
  showGarageBadge = false,
  unitCountLabel,
  garageFloorsLabel = null,
  summary = null,
  trailing = null,
  onToggle,
  children,
}: {
  tone: FloorStockTone
  notSellable?: boolean
  selected?: boolean
  expanded: boolean
  unitsId: string
  ariaLabel: string
  icon: LucideIcon
  badgeLabel: string
  showGarageBadge?: boolean
  unitCountLabel: string
  garageFloorsLabel?: string | null
  summary?: ReactNode
  trailing?: ReactNode
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div
      data-floor-tone={tone}
      data-not-sellable={notSellable ? 'true' : undefined}
      className={cn(
        'flex w-full flex-col rounded-lg',
        notSellable ? NOT_SELLABLE_SURFACE : FLOOR_STOCK_TONES[tone],
        selected && 'ring-2 ring-primary',
      )}
    >
      <div className="relative">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={unitsId}
          aria-label={ariaLabel}
          onClick={onToggle}
          className="absolute inset-0 rounded-lg"
        />
        <div className="pointer-events-none relative flex w-full items-center gap-3 px-2 py-3">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-background/80 text-primary">
              <Icon className="size-4" />
            </span>
            <Badge>{badgeLabel}</Badge>
            {showGarageBadge ? <Badge variant="outline">Garagem</Badge> : null}
            {notSellable ? <Badge variant="outline">Não vendável</Badge> : null}
            <Badge variant="secondary">{unitCountLabel}</Badge>
            {garageFloorsLabel ? (
              <Badge variant="outline" aria-label={`Garagens: ${garageFloorsLabel}`}>
                <CarIcon aria-hidden />
                {garageFloorsLabel}
              </Badge>
            ) : null}
            {summary}
          </span>
          <span className="pointer-events-auto relative z-10">
            {trailing ?? (
              <ChevronDownIcon
                className={cn('size-4 text-muted-foreground transition-transform', expanded && 'rotate-180')}
                aria-hidden
              />
            )}
          </span>
        </div>
      </div>
      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
          expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden" inert={expanded ? undefined : true} aria-hidden={expanded ? undefined : true}>
          <div id={unitsId} className="flex flex-wrap gap-2 px-2 pt-2 pb-2">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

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
