import { useRef, useState } from 'react'
import { ListIcon } from 'lucide-react'
import { floorKindLabel, floorLabel } from '@/apps/builder/lib/floor-stack'
import { unitStatusLegend, type UnitStatus } from '@/apps/builder/lib/unit-status'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { builderApi, type Building, type Unit } from '@/lib/api'

type StatusRow = {
  key: string
  label: string
  detail?: string
  counts: Record<UnitStatus, number>
  total: number
}

type RowGroup = {
  key: string
  title: string | null
  rows: StatusRow[]
}

function emptyCounts(): Record<UnitStatus, number> {
  return { available: 0, pre_reserved: 0, reserved: 0, sold: 0, unavailable: 0 }
}

function countUnits(units: Unit[]): Pick<StatusRow, 'counts' | 'total'> {
  const counts = emptyCounts()

  for (const unit of units) {
    if (unit.status in counts) {
      counts[unit.status as UnitStatus] += 1
    }
  }

  return { counts, total: units.length }
}

const NO_FLOOR = Number.NEGATIVE_INFINITY

function towerGroups(building: Building): RowGroup[] {
  return (building.towers ?? []).map((tower) => {
    const unitsByFloor = new Map<number, Unit[]>()

    for (const unit of tower.units ?? []) {
      const number = unit.floor ?? NO_FLOOR
      const list = unitsByFloor.get(number) ?? []
      list.push(unit)
      unitsByFloor.set(number, list)
    }

    const kinds = new Map((tower.floors ?? []).map((floor) => [floor.number, floor.kind]))
    const numbers = [...new Set([...kinds.keys(), ...unitsByFloor.keys()])].toSorted((a, b) => b - a)

    return {
      key: tower.id,
      title: tower.name,
      rows: numbers.map((number) => {
        const kind = kinds.get(number)

        return {
          key: String(number),
          label: number === NO_FLOOR ? 'Sem pavimento' : floorLabel(number),
          detail: kind ? floorKindLabel(kind) : undefined,
          ...countUnits(unitsByFloor.get(number) ?? []),
        }
      }),
    }
  })
}

function houseGroups(building: Building): RowGroup[] {
  return [
    {
      key: 'house',
      title: null,
      rows: (building.units ?? []).map((unit) => ({
        key: unit.id,
        label: unit.code || 'Unidade',
        ...countUnits([unit]),
      })),
    },
  ]
}

function blockGroups(building: Building): RowGroup[] {
  const blocks = new Map<string, { name: string; sortOrder: number; units: Unit[] }>()

  for (const unit of building.units ?? []) {
    const key = unit.block?.id ?? 'none'
    const entry = blocks.get(key) ?? {
      name: unit.block?.name ?? 'Sem quadra',
      sortOrder: unit.block?.sort_order ?? Number.MAX_SAFE_INTEGER,
      units: [],
    }
    entry.units.push(unit)
    blocks.set(key, entry)
  }

  const rows = [...blocks.entries()]
    .toSorted(([, a], [, b]) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'pt-BR'))
    .map(([key, entry]) => ({ key, label: entry.name, ...countUnits(entry.units) }))

  return [{ key: 'blocks', title: null, rows }]
}

function StatusTable({ firstColumn, rows }: { firstColumn: string; rows: StatusRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{firstColumn}</TableHead>
          <TableHead className="text-right">Total</TableHead>
          {unitStatusLegend.map(({ status, label, color }) => (
            <TableHead key={status} className="text-right">
              <span className="inline-flex items-center gap-1.5">
                <span className={`size-2 rounded-full ${color}`} />
                {label}
              </span>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell>
              <span className="font-medium">{row.label}</span>
              {row.detail ? <span className="ml-2 text-xs text-muted-foreground">{row.detail}</span> : null}
            </TableCell>
            <TableCell className="text-right tabular-nums">{row.total}</TableCell>
            {unitStatusLegend.map(({ status }) => (
              <TableCell key={status} className="text-right tabular-nums text-muted-foreground">
                {row.counts[status] || '—'}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function BuildingFloorsDialog({
  building,
  label = 'Detalhes',
  buttonClassName,
}: {
  building: Building
  label?: string
  buttonClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<Building | null>(null)
  const [error, setError] = useState(false)
  const request = useRef(0)

  function load() {
    const current = ++request.current
    setError(false)

    builderApi
      .getBuilding(building.id)
      .then((loaded) => {
        if (current === request.current) setDetail(loaded)
      })
      .catch(() => {
        if (current === request.current) setError(true)
      })
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) load()
  }

  const form = building.form ?? 'vertical'
  const vertical = form === 'vertical'
  const house = form === 'house'
  const groups = detail ? (vertical ? towerGroups(detail) : house ? houseGroups(detail) : blockGroups(detail)) : []
  const hasRows = groups.length > 0 && (vertical || groups.some((group) => group.rows.length > 0))

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn('mt-auto self-start', buttonClassName)}
        aria-label={`${label} de ${building.name}`}
        onClick={() => handleOpenChange(true)}
      >
        <ListIcon />
        {label}
      </Button>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{building.name}</DialogTitle>
          <DialogDescription>
            {vertical
              ? 'Unidades por pavimento e status.'
              : house
                ? 'Unidade e status.'
                : 'Unidades por quadra e status.'}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="pb-2">
          {error ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-destructive">Não foi possível carregar os detalhes.</p>
              <Button type="button" size="sm" variant="outline" onClick={load}>
                Tentar novamente
              </Button>
            </div>
          ) : !detail ? (
            <p className="text-sm text-muted-foreground">Carregando detalhes...</p>
          ) : !hasRows ? (
            <p className="text-sm text-muted-foreground">
              {vertical ? 'Nenhuma torre cadastrada.' : 'Nenhuma unidade cadastrada.'}
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.key} className="space-y-2">
                {group.title ? <h3 className="text-sm font-semibold">{group.title}</h3> : null}
                {group.rows.length > 0 ? (
                  <StatusTable
                    firstColumn={vertical ? 'Pavimento' : house ? 'Unidade' : 'Quadra'}
                    rows={group.rows}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Nenhum pavimento cadastrado.</p>
                )}
              </section>
            ))
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
