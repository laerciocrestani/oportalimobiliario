import { useMemo, useState } from 'react'
import {
  Building2Icon,
  ChevronDownIcon,
  DoorOpenIcon,
  StoreIcon,
  WarehouseIcon,
  type LucideIcon,
} from 'lucide-react'
import {
  bedroomSummary,
  floorPriceSummary,
  floorStockSummary,
  groupUnitsByFloor,
  rowTitle,
  type BrokerFloorRow,
} from '@/apps/broker/lib/broker-floor-rows'
import { unitStatusLabels, unitStatusLegend, type UnitStatus } from '@/apps/builder/lib/unit-status'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { FloorKind, Tower, Unit, UnitsSummary } from '@/lib/api'
import {
  formatListedPrice,
  formatPriceCompetence,
  formatUnitSpecSummary,
} from '@/lib/unit-listing'
import { cn } from '@/lib/utils'

type UnitsTableProps = {
  units: Unit[]
  towers?: Tower[]
  unitsSummary?: UnitsSummary
  priceMode?: 'incc' | 'fixed'
  onUnitSelect: (unit: Unit) => void
}

const FLOOR_ROW_TONE = {
  hall: 'bg-amber-100 dark:bg-amber-950/40',
  residential: 'bg-[#e4efe0] dark:bg-[#1c2b1e]',
  commercial: 'bg-orange-100 dark:bg-orange-950/35',
  garage: 'bg-sky-100 dark:bg-sky-950/40',
} as const

const UNIT_CARD_TONE = {
  open: 'bg-card ring-1 ring-foreground/10',
  sold: 'border border-dashed border-slate-400 bg-slate-50 text-slate-700 dark:bg-slate-950/40 dark:text-slate-200',
  reserved: 'border border-dashed border-orange-500 bg-orange-50 text-orange-950 dark:bg-orange-950/40 dark:text-orange-100',
  pre_reserved: 'border border-dashed border-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
  unavailable: 'border border-dashed border-red-400 bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-100',
} as const

function floorTone(row: BrokerFloorRow): keyof typeof FLOOR_ROW_TONE {
  if (row.kind === 'garage' || (row.floor != null && row.floor < 0)) {
    return 'garage'
  }

  if (row.kind === 'hall' || row.kind === 'commercial' || row.kind === 'residential') {
    return row.kind
  }

  return 'residential'
}

function floorIcon(kind: FloorKind | null, floor: number | null): LucideIcon {
  if (kind === 'garage' || (floor != null && floor < 0)) {
    return WarehouseIcon
  }

  if (kind === 'commercial') {
    return StoreIcon
  }

  if (kind === 'hall') {
    return DoorOpenIcon
  }

  return Building2Icon
}

function unitCardTone(unit: Unit): keyof typeof UNIT_CARD_TONE {
  if (unit.status === 'sold' || unit.status === 'reserved' || unit.status === 'pre_reserved' || unit.status === 'unavailable') {
    return unit.status
  }

  return 'open'
}

function unitStatusStamp(unit: Unit): string | null {
  if (unit.status === 'available') {
    return null
  }

  return unitStatusLabels[unit.status as UnitStatus] ?? unit.status
}

function BuilderUnitCard({
  unit,
  priceMode,
  onSelect,
}: {
  unit: Unit
  priceMode?: 'incc' | 'fixed'
  onSelect: (unit: Unit) => void
}) {
  const tone = unitCardTone(unit)
  const stamp = unitStatusStamp(unit)
  const area = formatUnitSpecSummary({
    private_area_m2: unit.private_area_m2,
    area_m2: unit.area_m2,
  })
  const competence = formatPriceCompetence(unit.price_competence)

  return (
    <div
      data-unit-status={unit.status}
      className={cn('flex w-fit min-w-36 flex-col items-start gap-1 rounded-xl px-3 py-3 text-left', UNIT_CARD_TONE[tone])}
    >
      <span className="text-sm font-bold tabular-nums">{unit.code}</span>
      {stamp ? <span className="text-xs font-semibold tracking-wide uppercase">{stamp}</span> : null}
      <span className="text-sm font-bold tabular-nums whitespace-nowrap">{formatListedPrice(unit.price)}</span>
      {area ? <span className="text-sm text-muted-foreground tabular-nums whitespace-nowrap">{area}</span> : null}
      {unit.price && competence && priceMode !== 'fixed' ? (
        <span className="text-xs text-muted-foreground whitespace-nowrap">INCC-M · {competence}</span>
      ) : null}
      {priceMode === 'fixed' && unit.price ? (
        <span className="text-xs text-muted-foreground">Valor fixo</span>
      ) : null}
      <div className="mt-1 w-full">
        <Button size="sm" className="w-full" type="button" onClick={() => onSelect(unit)}>
          Abrir
        </Button>
      </div>
    </div>
  )
}

function FloorMapRow({
  row,
  title,
  showBedrooms,
  expanded,
  priceMode,
  onToggle,
  onUnitSelect,
}: {
  row: BrokerFloorRow
  title: string
  showBedrooms: boolean
  expanded: boolean
  priceMode?: 'incc' | 'fixed'
  onToggle: () => void
  onUnitSelect: (unit: Unit) => void
}) {
  const Icon = floorIcon(row.kind, row.floor)
  const bedrooms = row.kind === 'garage' ? null : bedroomSummary(row.units)
  const unitsId = `builder-floor-${row.key}`
  const tone = floorTone(row)

  return (
    <div data-floor-tone={tone} className={cn('flex w-full flex-col rounded-lg', FLOOR_ROW_TONE[tone])}>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={unitsId}
        onClick={onToggle}
        className={cn(
          'grid w-full grid-cols-1 items-center gap-x-4 gap-y-1 px-3 py-3 text-left',
          showBedrooms
            ? 'sm:grid-cols-[max-content_max-content_minmax(0,1fr)_max-content_max-content]'
            : 'sm:grid-cols-[max-content_minmax(0,1fr)_max-content_max-content]',
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-background/80 text-primary">
            <Icon className="size-4" />
          </span>
          <span className="font-medium">{title}</span>
        </span>
        {showBedrooms ? <span className="text-sm text-muted-foreground">{bedrooms}</span> : null}
        <span className="text-sm">{floorStockSummary(row.units, row.kind === 'garage')}</span>
        <span className="text-sm font-medium tabular-nums whitespace-nowrap sm:text-right">{floorPriceSummary(row.units)}</span>
        <ChevronDownIcon className={cn('size-4 justify-self-end transition-transform', expanded && 'rotate-180')} />
      </button>
      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
          expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden" inert={expanded ? undefined : true} aria-hidden={expanded ? undefined : true}>
          <div id={unitsId} className="flex flex-wrap gap-2 p-2">
            {row.units.map((unit) => (
              <BuilderUnitCard key={unit.id} unit={unit} priceMode={priceMode} onSelect={onUnitSelect} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function UnitsTable({
  units,
  towers = [],
  unitsSummary,
  priceMode,
  onUnitSelect,
}: UnitsTableProps) {
  const [towerFilter, setTowerFilter] = useState<string>('all')
  const [openFloorKey, setOpenFloorKey] = useState<string | null>(null)

  const sortedTowers = useMemo(
    () =>
      [...towers].sort((a, b) => {
        if (a.sort_order !== b.sort_order) {
          return a.sort_order - b.sort_order
        }

        return a.name.localeCompare(b.name)
      }),
    [towers],
  )

  const filteredUnits = useMemo(() => {
    if (towerFilter === 'all') {
      return units
    }

    return units.filter((unit) => String(unit.tower_id ?? unit.tower?.id) === towerFilter)
  }, [towerFilter, units])

  const floorRows = useMemo(() => groupUnitsByFloor(filteredUnits), [filteredUnits])
  const showTowerName = useMemo(() => {
    const names = new Set(floorRows.flatMap((row) => (row.towerName ? [row.towerName] : [])))
    return names.size > 1
  }, [floorRows])
  const showBedrooms = useMemo(
    () => floorRows.some((row) => row.kind !== 'garage' && bedroomSummary(row.units) != null),
    [floorRows],
  )

  return (
    <div className="flex flex-col gap-3">
      {unitsSummary ? (
        <div className="flex flex-wrap gap-3">
          <span className="text-xs text-muted-foreground">
            Total: <strong className="text-foreground">{unitsSummary.total}</strong>
          </span>
          {unitStatusLegend.map(({ status, label, color }) => {
            const count = unitsSummary[status]
            if (!count) {
              return null
            }

            return (
              <span key={status} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className={`size-2 rounded-full ${color}`} />
                {count} {label.toLowerCase()}
              </span>
            )
          })}
        </div>
      ) : null}

      {sortedTowers.length > 1 ? (
        <Tabs
          value={towerFilter}
          onValueChange={(value) => {
            setTowerFilter(value)
            setOpenFloorKey(null)
          }}
        >
          <TabsList>
            <TabsTrigger value="all">Todas</TabsTrigger>
            {sortedTowers.map((tower) => (
              <TabsTrigger key={tower.id} value={String(tower.id)}>
                {tower.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      <p className="text-sm text-muted-foreground">Abra um pavimento para ver as unidades.</p>

      <div className="flex flex-col gap-2">
        {floorRows.map((row) => {
          const title = rowTitle(row, showTowerName)
          const expanded = openFloorKey === row.key

          return (
            <FloorMapRow
              key={row.key}
              row={row}
              title={title}
              showBedrooms={showBedrooms}
              expanded={expanded}
              priceMode={priceMode}
              onToggle={() => setOpenFloorKey(expanded ? null : row.key)}
              onUnitSelect={onUnitSelect}
            />
          )
        })}
        {floorRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma unidade neste empreendimento.</p>
        ) : null}
      </div>
    </div>
  )
}
