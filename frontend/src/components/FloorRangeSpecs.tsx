import { Fragment, type ReactNode } from 'react'
import { BathIcon, BedIcon } from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import type { Unit } from '@/lib/api'
import { formatListedPrice } from '@/lib/unit-listing'
import { cn } from '@/lib/utils'

function positiveNumbers(values: Array<number | null>): number[] {
  return values.filter((value): value is number => value != null && Number.isFinite(value) && value > 0)
}

function countOf(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value) || value <= 0) {
    return null
  }

  return Math.trunc(value)
}

function moneyValues(units: Unit[]): number[] {
  return positiveNumbers(units.map((unit) => {
    if (unit.price == null || unit.price === '') {
      return null
    }

    return Number(unit.price)
  }))
}

function areaValues(units: Unit[]): number[] {
  return positiveNumbers(units.map((unit) => {
    const raw = unit.private_area_m2 || unit.area_m2
    if (raw == null || raw === '') {
      return null
    }

    return Number(raw)
  }))
}

function countValues(units: Unit[], pick: (unit: Unit) => number | null | undefined): number[] {
  return positiveNumbers(units.map((unit) => countOf(pick(unit))))
}

function formatMeters(value: number): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function areaLabel(values: number[]): string | null {
  if (values.length === 0) {
    return null
  }

  const min = Math.min(...values)
  const max = Math.max(...values)

  if (min === max) {
    return `${formatMeters(min)} m²`
  }

  return `${formatMeters(min)} a ${formatMeters(max)} m²`
}

function priceLabel(values: number[]): string | null {
  if (values.length === 0) {
    return null
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  const low = formatListedPrice(String(min))

  if (min === max) {
    return low
  }

  return `${low} até ${formatListedPrice(String(max))}`
}

function countLabel(values: number[], singular: string, plural: string): string | null {
  if (values.length === 0) {
    return null
  }

  const min = Math.min(...values)
  const max = Math.max(...values)

  if (min === max) {
    return `${min} ${min === 1 ? singular : plural}`
  }

  return `${min} a ${max} ${plural}`
}

export function FloorRangeSpecs({ units, className }: { units: Unit[]; className?: string }) {
  const price = priceLabel(moneyValues(units))
  const area = areaLabel(areaValues(units))
  const bedrooms = countLabel(
    countValues(units, (unit) => unit.bedrooms ?? unit.house?.bedrooms),
    'dormitório',
    'dormitórios',
  )
  const bathrooms = countLabel(
    countValues(units, (unit) => unit.bathrooms ?? unit.house?.bathrooms),
    'banheiro',
    'banheiros',
  )
  const parts: ReactNode[] = []

  if (price) {
    parts.push(
      <span key="price" className="font-medium tabular-nums whitespace-nowrap text-foreground">
        {price}
      </span>,
    )
  }

  if (area) {
    parts.push(
      <span key="area" className="tabular-nums whitespace-nowrap">
        {area}
      </span>,
    )
  }

  if (bedrooms) {
    parts.push(
      <span key="bedrooms" className="inline-flex items-center gap-1 whitespace-nowrap" aria-label={bedrooms}>
        <BedIcon className="size-3 shrink-0" aria-hidden />
        {bedrooms}
      </span>,
    )
  }

  if (bathrooms) {
    parts.push(
      <span key="bathrooms" className="inline-flex items-center gap-1 whitespace-nowrap" aria-label={bathrooms}>
        <BathIcon className="size-3 shrink-0" aria-hidden />
        {bathrooms}
      </span>,
    )
  }

  if (parts.length === 0) {
    return null
  }

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground', className)}>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 ? <Separator orientation="vertical" className="h-3" /> : null}
          {part}
        </Fragment>
      ))}
    </span>
  )
}
