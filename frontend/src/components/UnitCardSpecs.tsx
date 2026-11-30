import { Fragment, type ReactNode } from 'react'
import { BathIcon, BedIcon } from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

function parseCount(value: string | number | null | undefined): number | null {
  if (value == null || value === '') {
    return null
  }

  const amount = typeof value === 'number' ? value : Number(String(value).trim().replace(',', '.'))

  if (!Number.isFinite(amount)) {
    return null
  }

  const count = Math.trunc(amount)

  return count > 0 ? count : null
}

function formatAreaLabel(value: string | number | null | undefined): string | null {
  if (value == null || value === '') {
    return null
  }

  const normalized = String(value).trim().replace(',', '.')
  const amount = Number(normalized)

  if (normalized === '' || !Number.isFinite(amount)) {
    return null
  }

  return `${amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²`
}

export function UnitCardSpecs({
  areaM2,
  bedrooms,
  bathrooms,
  className,
}: {
  areaM2?: string | number | null
  bedrooms?: string | number | null
  bathrooms?: string | number | null
  className?: string
}) {
  const area = formatAreaLabel(areaM2)
  const beds = parseCount(bedrooms)
  const baths = parseCount(bathrooms)
  const parts: ReactNode[] = []

  if (area) {
    parts.push(
      <span key="area" className="tabular-nums whitespace-nowrap">
        {area}
      </span>,
    )
  }

  if (beds != null) {
    parts.push(
      <span
        key="bedrooms"
        className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap"
        aria-label={`${beds} ${beds === 1 ? 'dorm' : 'dorms'}`}
      >
        <BedIcon className="size-3 shrink-0" aria-hidden />
        {beds}
      </span>,
    )
  }

  if (baths != null) {
    parts.push(
      <span
        key="bathrooms"
        className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap"
        aria-label={`${baths} ${baths === 1 ? 'banheiro' : 'banheiros'}`}
      >
        <BathIcon className="size-3 shrink-0" aria-hidden />
        {baths}
      </span>,
    )
  }

  if (parts.length === 0) {
    return null
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-muted-foreground', className)}>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 ? <Separator orientation="vertical" className="h-3" /> : null}
          {part}
        </Fragment>
      ))}
    </div>
  )
}
