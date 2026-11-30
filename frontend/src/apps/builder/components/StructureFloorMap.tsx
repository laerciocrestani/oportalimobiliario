import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BanIcon,
  BedIcon,
  Building2Icon,
  CarIcon,
  CheckIcon,
  ClipboardCopyIcon,
  ClipboardPasteIcon,
  CopyPlusIcon,
  CrownIcon,
  DoorOpenIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  EyeOffIcon,
  Flower2Icon,
  GalleryVerticalIcon,
  HomeIcon,
  HotelIcon,
  LampIcon,
  LayersIcon,
  ListFilterIcon,
  PlusIcon,
  StoreIcon,
  Trash2Icon,
  WarehouseIcon,
  type LucideIcon,
} from 'lucide-react'
import { addFloor, appendFloorUnit, duplicateFloor, duplicateFloorInsertNumber, duplicateUnit, floorCharacteristics, floorKindLabel, floorLabel, floorPurposeOptions, floorStackLabel, floorUnitTypeLabel, floorUnitTypeOptions, floorsTopToBottom, isBelowEntranceHall, pasteFloorCharacteristics, removeFloor, removeUnit, resizeFloorUnits, setFloorNotSellable, setFloorPurpose, setFloorUnitType, setUnitNotSellable, unitCharacteristics, unitIsNotSellable, type FloorClipboard, type StackCategory, type StackFloor, type StackTower, type StackUnit, type UnitRole } from '@/apps/builder/lib/floor-stack'
import { inccToBrl } from '@/apps/builder/lib/incc-price'
import { formatGroupedInteger } from '@/apps/builder/lib/unit-input-mask'
import { useStructureEditor } from '@/apps/builder/components/structure-editor-context'
import { StructureEditor } from '@/apps/builder/components/StructureEditor'
import { ConfirmRemovalDialog } from '@/apps/builder/components/ConfirmRemovalDialog'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { FloorKind, FloorUnitType } from '@/lib/api'
import { cn } from '@/lib/utils'

type FloorFilter = 'all' | FloorKind

const FILTERS: { value: FloorFilter; label: string }[] = [
  { value: 'all', label: 'Todos os pavimentos' },
  { value: 'residential', label: 'Residencial' },
  { value: 'commercial', label: 'Comercial' },
  { value: 'hall', label: 'Hall' },
  { value: 'garage', label: 'Garagem' },
]

function unitNoun(count: number): string {
  return count === 1 ? 'unidade' : 'unidades'
}

function floorUnitCountLabel(floor: StackFloor): string {
  const total = floor.units.length
  const sellable = floor.units.reduce((count, unit) => count + (unitIsNotSellable(floor, unit) ? 0 : 1), 0)
  const noun = unitNoun(total)

  if (sellable === total) {
    return `${total} ${noun}`
  }

  return `${total}/${sellable} ${noun}`
}

function attachedGarageLabel(numbers: readonly number[]): string | null {
  if (numbers.length === 0) {
    return null
  }

  return [...numbers]
    .toSorted((left, right) => left - right)
    .map((number) => floorLabel(number))
    .join(', ')
}

function countedSpec(value: string, singular: string, plural: string): string | null {
  const normalized = value.trim()
  const amount = Number(normalized)

  if (normalized === '' || !Number.isFinite(amount)) {
    return null
  }

  const count = Math.trunc(amount)

  return `${count} ${count === 1 ? singular : plural}`
}

const FLOOR_ROW_TONE = {
  hall: 'bg-amber-100 dark:bg-amber-950/40',
  residential: 'bg-[#e4efe0] dark:bg-[#1c2b1e]',
  commercial: 'bg-orange-100 dark:bg-orange-950/35',
  garage: 'bg-sky-100 dark:bg-sky-950/40',
  basement: 'bg-violet-100 dark:bg-violet-950/40',
} as const

const UNIT_CARD_SELECTED =
  'bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] hover:bg-[oklch(from_var(--primary)_0.9_calc(c*0.45)_h)] data-[state=selected]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] dark:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] dark:hover:bg-[oklch(from_var(--primary)_0.35_calc(c*0.45)_h)] dark:data-[state=selected]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] ring-1 ring-primary/40'

const UNIT_CARD_OPEN = 'bg-card ring-1 ring-foreground/10'

const NOT_SELLABLE_SURFACE = 'bg-muted text-muted-foreground'

function floorBadgeLabel(number: number, belowHall: boolean): string {
  if (belowHall && number >= 0) {
    return 'Subsolo'
  }

  if (number < 0) {
    return `Subsolo ${Math.abs(number)}`
  }

  if (number === 0) {
    return 'Térreo'
  }

  return `${number}º pavimento`
}

function floorRowTone(floor: StackFloor, belowHall: boolean): keyof typeof FLOOR_ROW_TONE {
  if (belowHall || floor.number < 0) {
    return 'basement'
  }

  return floor.kind
}

function displayedKind(floor: StackFloor, floors: StackFloor[]): StackFloor['kind'] {
  return isBelowEntranceHall(floor.number, floors) ? 'garage' : floor.kind
}

const PURPOSE_ICONS: Record<'hall' | 'residential' | 'commercial' | 'garage', LucideIcon> = {
  hall: DoorOpenIcon,
  residential: Building2Icon,
  commercial: StoreIcon,
  garage: WarehouseIcon,
}

function hallAddEntries(category: StackCategory): Array<{ role: UnitRole; label: string; icon: LucideIcon }> {
  const spot = { role: 'garage' as const, label: 'Adicionar garagem', icon: CarIcon }

  if (category === 'residential') {
    return [spot]
  }

  return [{ role: 'habitable' as const, label: 'Adicionar loja', icon: StoreIcon }, spot]
}

const TYPE_ICONS: Record<FloorUnitType, LucideIcon> = {
  apartment: Building2Icon,
  penthouse: CrownIcon,
  duplex: LayersIcon,
  triplex: GalleryVerticalIcon,
  garden: Flower2Icon,
  loft: LampIcon,
  studio: BedIcon,
  flat: HotelIcon,
  store: StoreIcon,
}

function floorIcon(kind: FloorKind): LucideIcon {
  return PURPOSE_ICONS[kind]
}

function shownUnitType(floor: StackFloor, belowHall: boolean): FloorUnitType | null {
  if (belowHall || floor.kind === 'garage' || floor.kind === 'hall' || floor.unitType == null) {
    return null
  }

  if (floor.kind === 'commercial') {
    return floor.unitType === 'store' ? 'store' : null
  }

  return floor.unitType
}

function formatMoney(value: string): string {
  const normalized = value.trim().replace(',', '.')
  const amount = Number(normalized)

  if (normalized === '' || !Number.isFinite(amount)) {
    return '—'
  }

  return amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatArea(value: string): string {
  const normalized = value.trim().replace(',', '.')
  const amount = Number(normalized)

  if (normalized === '' || !Number.isFinite(amount)) {
    return '—'
  }

  return `${amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²`
}

export function StructureFloorMap() {
  const { actions, meta } = useStructureEditor()
  const tower = meta.selectedTower
  const floor = meta.selectedFloor
  const [filter, setFilter] = useState<FloorFilter>('all')
  const [selectedUnitKey, setSelectedUnitKey] = useState<string | null>(null)
  const [openFloors, setOpenFloors] = useState<ReadonlySet<number>>(() =>
    new Set(floor?.number == null ? [] : [floor.number]),
  )
  const [copiedCharacteristics, setCopiedCharacteristics] = useState<Partial<StackUnit> | null>(null)
  const [copiedFloor, setCopiedFloor] = useState<FloorClipboard | null>(null)
  const floors = tower ? floorsTopToBottom(tower.floors) : []
  const visibleFloors = filter === 'all' ? floors : floors.filter((item) => displayedKind(item, floors) === filter)
  const selectedUnit = floor?.units.find((unit) => unit.key === selectedUnitKey) ?? null
  const allVisibleOpen = visibleFloors.length > 0 && visibleFloors.every((item) => openFloors.has(item.number))

  useEffect(() => {
    const number = floor?.number

    if (number == null) {
      return
    }

    setOpenFloors((current) => {
      if (current.has(number)) {
        return current
      }

      const next = new Set(current)
      next.add(number)

      return next
    })
  }, [floor?.number])

  function toggleFloor(number: number) {
    const willOpen = !openFloors.has(number)
    setSelectedUnitKey(null)
    setOpenFloors((current) => {
      const next = new Set(current)

      if (next.has(number)) {
        next.delete(number)
      } else {
        next.add(number)
      }

      return next
    })

    if (willOpen) {
      actions.selectFloor(number)
    }
  }

  function expandFloor(number: number) {
    setOpenFloors((current) => {
      if (current.has(number)) {
        return current
      }

      const next = new Set(current)
      next.add(number)

      return next
    })
    actions.selectFloor(number)
  }

  function setVisibleFloorsOpen(open: boolean) {
    setOpenFloors((current) => {
      const next = new Set(current)

      for (const item of visibleFloors) {
        if (open) {
          next.add(item.number)
        } else {
          next.delete(item.number)
        }
      }

      return next
    })
  }

  function insertFloor(where: 'above' | 'basement') {
    if (!tower) {
      return
    }

    const next = addFloor(tower, where)
    actions.updateTower(next)
    const created = next.floors.find((item) => !tower.floors.some((current) => current.number === item.number))

    if (created) {
      expandFloor(created.number)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold">Mapa de pavimentos</h3>
        <p className="text-sm text-muted-foreground">Selecione um pavimento e escolha a unidade para editar.</p>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.85fr)]">
        <Card size="sm">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<Button type="button" variant="outline" size="icon" aria-label="Adicionar" />}
                  >
                    <PlusIcon />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuGroup>
                      {allVisibleOpen ? (
                        <DropdownMenuItem onClick={() => setVisibleFloorsOpen(false)}>
                          <EyeOffIcon />
                          Esconder unidades
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => setVisibleFloorsOpen(true)}>
                          <EyeIcon />
                          Mostrar unidades
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => insertFloor('above')}>
                        <ArrowUpIcon />
                        Adicionar pavimento
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => insertFloor('basement')}>
                        <ArrowDownIcon />
                        Adicionar subsolo
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button type="button" variant="outline" />}>
                    <ListFilterIcon data-icon="inline-start" />
                    Filtros
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Tipo de pavimento</DropdownMenuLabel>
                      {FILTERS.map((item) => (
                        <DropdownMenuItem key={item.value} onClick={() => setFilter(item.value)}>
                          {item.label}
                          {filter === item.value ? <CheckIcon className="ml-auto" /> : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            {visibleFloors.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">Nenhum pavimento nesse filtro.</p>
            ) : (
              visibleFloors.map((item) => (
                <FloorRow
                  key={item.number}
                  floor={item}
                  belowHall={isBelowEntranceHall(item.number, floors)}
                  stackLabel={floorStackLabel(item.number, floors)}
                  selected={floor?.number === item.number}
                  expanded={openFloors.has(item.number)}
                  selectedUnitKey={selectedUnitKey}
                  onSelect={() => toggleFloor(item.number)}
                  onShowDetails={() => {
                    setSelectedUnitKey(null)
                    actions.selectFloor(item.number)
                  }}
                  onSelectUnit={setSelectedUnitKey}
                  onExpand={() => expandFloor(item.number)}
                  copiedCharacteristics={copiedCharacteristics}
                  onCopyCharacteristics={(source) => setCopiedCharacteristics(unitCharacteristics(source))}
                  copiedFloor={copiedFloor}
                  onCopyFloor={() => setCopiedFloor(floorCharacteristics(item))}
                />
              ))
            )}
          </CardContent>
        </Card>

        {selectedUnit ? (
          <StructureEditor.SelectedUnit unit={selectedUnit} />
        ) : floor ? (
          <FloorDetails floor={floor} />
        ) : (
          <StructureEditor.SelectedUnit unit={null} />
        )}
      </div>
    </div>
  )
}

function FloorChoiceSelect({
  label,
  value,
  options,
  iconFor,
  labelFor,
  onChange,
}: {
  label: string
  value: string
  options: readonly string[]
  iconFor: (option: string) => LucideIcon
  labelFor: (option: string) => string
  onChange: (option: string) => void
}) {
  const selected = options.includes(value)
  const SelectedIcon = selected ? iconFor(value) : null

  return (
    <FieldSet>
      <FieldLegend variant="label">{label}</FieldLegend>
      <Select
        value={selected ? value : null}
        onValueChange={(next) => {
          if (next == null || next === value) {
            return
          }

          onChange(next)
        }}
      >
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue>
            {SelectedIcon ? <SelectedIcon /> : null}
            {selected ? labelFor(value) : 'Selecione'}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => {
              const Icon = iconFor(option)

              return (
                <SelectItem key={option} value={option}>
                  <Icon />
                  {labelFor(option)}
                </SelectItem>
              )
            })}
          </SelectGroup>
        </SelectContent>
      </Select>
    </FieldSet>
  )
}

function FloorDetails({ floor }: { floor: StackFloor }) {
  const { actions, meta } = useStructureEditor()
  const tower = meta.selectedTower
  const towerFloors = tower?.floors ?? []
  const belowHall = isBelowEntranceHall(floor.number, towerFloors)
  const kind = belowHall ? 'garage' : floor.kind
  const purposes = floorPurposeOptions(floor.number, towerFloors, meta.category ?? 'mixed')
  const types = floorUnitTypeOptions(kind, floor.number, towerFloors)
  const unitType = shownUnitType(floor, belowHall)
  const typeLabel = unitType == null ? null : floorUnitTypeLabel(unitType)
  const KindIcon = unitType == null ? floorIcon(kind) : TYPE_ICONS[unitType]

  function choosePurpose(kind: 'hall' | 'residential' | 'commercial' | 'garage') {
    if (!tower || kind === floor.kind) {
      return
    }

    actions.updateTower(setFloorPurpose(tower, floor.number, kind))
  }

  function chooseType(unitType: FloorUnitType) {
    if (!tower || unitType === floor.unitType) {
      return
    }

    actions.updateTower(setFloorUnitType(tower, floor.number, unitType))
  }

  return (
    <Card size="sm" className="md:sticky md:top-4">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {floorStackLabel(floor.number, towerFloors)}
          {typeLabel ? <Badge variant="outline">{typeLabel}</Badge> : null}
        </CardTitle>
        <CardDescription>{floorUnitCountLabel(floor)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {purposes.length > 0 ? (
          <FloorChoiceSelect
            label="Finalidade"
            value={floor.kind}
            options={purposes}
            iconFor={(option) => PURPOSE_ICONS[option as keyof typeof PURPOSE_ICONS]}
            labelFor={(option) => floorKindLabel(option as FloorKind)}
            onChange={(option) => {
              if (option === 'hall' || option === 'residential' || option === 'commercial' || option === 'garage') {
                choosePurpose(option)
              }
            }}
          />
        ) : (
          <FieldSet>
            <FieldLegend variant="label">Finalidade</FieldLegend>
            <div className="flex items-center gap-2 text-sm">
              <KindIcon className="size-4 text-primary" />
              {floorKindLabel(kind)}
            </div>
          </FieldSet>
        )}
        {types.length > 0 ? (
          <FloorChoiceSelect
            label="Tipo"
            value={floor.unitType ?? ''}
            options={types}
            iconFor={(option) => TYPE_ICONS[option as FloorUnitType]}
            labelFor={(option) => floorUnitTypeLabel(option as FloorUnitType)}
            onChange={(option) => {
              if (option in TYPE_ICONS) {
                chooseType(option as FloorUnitType)
              }
            }}
          />
        ) : null}
        <StructureEditor.GarageStock />
      </CardContent>
    </Card>
  )
}

function FloorRow({
  floor,
  belowHall,
  stackLabel,
  selected,
  expanded,
  selectedUnitKey,
  onSelect,
  onShowDetails,
  onSelectUnit,
  onExpand,
  copiedCharacteristics,
  onCopyCharacteristics,
  copiedFloor,
  onCopyFloor,
}: {
  floor: StackFloor
  belowHall: boolean
  stackLabel: string
  selected: boolean
  expanded: boolean
  selectedUnitKey: string | null
  onSelect: () => void
  onShowDetails: () => void
  onSelectUnit: (unitKey: string) => void
  onExpand: () => void
  copiedCharacteristics: Partial<StackUnit> | null
  onCopyCharacteristics: (unit: StackUnit) => void
  copiedFloor: FloorClipboard | null
  onCopyFloor: () => void
}) {
  const unitType = shownUnitType(floor, belowHall)
  const Icon = unitType == null ? floorIcon(belowHall ? 'garage' : floor.kind) : TYPE_ICONS[unitType]
  const unitsId = `floor-units-${floor.number}`
  const tone = floorRowTone(floor, belowHall)
  const blocked = floor.notSellable === true
  const garages = attachedGarageLabel(floor.garageFloorNumbers)

  return (
    <div
      data-floor-tone={tone}
      data-not-sellable={blocked ? 'true' : undefined}
      className={cn(
        'flex w-full flex-col rounded-lg',
        blocked ? NOT_SELLABLE_SURFACE : FLOOR_ROW_TONE[tone],
        selected && 'ring-2 ring-primary',
      )}
    >
      <FloorActionsMenu
        floor={floor}
        selected={selected}
        onSelectUnit={onSelectUnit}
        onExpand={onExpand}
        copiedFloor={copiedFloor}
        onCopyFloor={onCopyFloor}
      >
        {(menu) => (
      <>
      <div className="relative">
        <button
          type="button"
          aria-pressed={selected}
          aria-expanded={expanded}
          aria-controls={unitsId}
          aria-label={stackLabel}
          onClick={onSelect}
          className="absolute inset-0 rounded-lg"
        />
        <div className="pointer-events-none relative flex w-full items-center gap-3 px-2 py-3">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-background/80 text-primary">
              <Icon className="size-4" />
            </span>
            <Badge>{floorBadgeLabel(floor.number, belowHall)}</Badge>
            {belowHall ? <Badge variant="outline">Garagem</Badge> : null}
            {blocked ? <Badge variant="outline">Não vendável</Badge> : null}
            <Badge variant="secondary">{floorUnitCountLabel(floor)}</Badge>
            {garages == null ? null : (
              <Badge variant="outline" aria-label={`Garagens: ${garages}`}>
                <CarIcon aria-hidden />
                {garages}
              </Badge>
            )}
          </span>
          <span className="pointer-events-auto relative z-10">{menu}</span>
        </div>
      </div>
      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
          expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden" inert={expanded ? undefined : true} aria-hidden={expanded ? undefined : true}>
          <div
            id={unitsId}
            className="px-2 pt-2 pb-2"
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest('[data-unit-row]')) {
                return
              }

              onShowDetails()
            }}
          >
            {floor.units.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {floor.kind === 'hall' ? 'O hall ainda não tem unidades.' : 'Nenhuma unidade neste pavimento.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {floor.units.toReversed().map((unit) => (
                  <UnitFloorCard
                    key={unit.key}
                    floor={floor}
                    unit={unit}
                    selected={selectedUnitKey === unit.key}
                    copiedCharacteristics={copiedCharacteristics}
                    onSelect={() => onSelectUnit(unit.key)}
                    onSelectUnit={onSelectUnit}
                    onCopyCharacteristics={() => onCopyCharacteristics(unit)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      </>
        )}
      </FloorActionsMenu>
    </div>
  )
}

function UnitCardPrice({ unit }: { unit: StackUnit }) {
  const { meta } = useStructureEditor()
  const quantity = formatGroupedInteger(unit.priceBase)
  const incc = meta.priceMode === 'incc'
  const reais = incc ? inccToBrl(unit.priceBase, unit.priceCompetence, meta.inccIndices ?? []) : null
  const shown = incc ? (reais == null ? '—' : formatMoney(reais.toFixed(2))) : formatMoney(unit.priceBase)

  if (!incc || quantity === '') {
    return <span className="text-sm font-bold tabular-nums whitespace-nowrap">{shown}</span>
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={<span title={`${quantity} INCC`} className="text-sm font-bold tabular-nums whitespace-nowrap" />}
      >
        {shown}
      </TooltipTrigger>
      <TooltipContent>{quantity} INCC</TooltipContent>
    </Tooltip>
  )
}

function UnitFloorCard({
  floor,
  unit,
  selected,
  copiedCharacteristics,
  onSelect,
  onSelectUnit,
  onCopyCharacteristics,
}: {
  floor: StackFloor
  unit: StackUnit
  selected: boolean
  copiedCharacteristics: Partial<StackUnit> | null
  onSelect: () => void
  onSelectUnit: (unitKey: string) => void
  onCopyCharacteristics: () => void
}) {
  const { actions } = useStructureEditor()
  const blocked = unitIsNotSellable(floor, unit)
  const bedrooms = countedSpec(unit.bedrooms, 'dorm', 'dorms')
  const bathrooms = countedSpec(unit.bathrooms, 'banheiro', 'banheiros')
  const garageLabel = unit.noGarage
    ? 'Sem vaga'
    : unit.assignedGarageCodes.length > 0
      ? unit.assignedGarageCodes.join(', ')
      : null

  function selectThisUnit() {
    actions.selectFloor(floor.number)
    onSelect()
  }

  return (
    <UnitActionsMenu
      floor={floor}
      unit={unit}
      copiedCharacteristics={copiedCharacteristics}
      onSelectUnit={onSelectUnit}
      onCopyCharacteristics={onCopyCharacteristics}
      triggerClassName=""
      render={
        <div
          data-unit-row=""
          data-not-sellable={blocked ? 'true' : undefined}
          data-state={selected ? 'selected' : undefined}
          role="button"
          tabIndex={0}
          aria-pressed={selected}
          aria-label={`Unidade ${unit.code}`}
          className={cn(
            'flex w-fit min-w-36 flex-col items-start gap-1 rounded-xl px-3 py-3 text-left',
            selected && UNIT_CARD_SELECTED,
            !selected && blocked && cn(NOT_SELLABLE_SURFACE, 'hover:bg-muted'),
            !selected && !blocked && UNIT_CARD_OPEN,
          )}
          onClick={(event) => {
            event.stopPropagation()
            selectThisUnit()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              event.stopPropagation()
              selectThisUnit()
            }
          }}
        />
      }
    >
      {(menu) => (
        <>
          <span className="flex w-full items-start justify-between gap-2">
            <span className="text-sm font-bold tabular-nums">{unit.code}</span>
            <span
              className="shrink-0"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              {menu}
            </span>
          </span>
          {blocked ? <Badge variant="outline">Não vendável</Badge> : null}
          <UnitCardPrice unit={unit} />
          <span className="text-sm text-muted-foreground tabular-nums whitespace-nowrap">{formatArea(unit.areaM2)}</span>
          {bedrooms ? <span className="text-xs text-muted-foreground">{bedrooms}</span> : null}
          {bathrooms ? <span className="text-xs text-muted-foreground">{bathrooms}</span> : null}
          {garageLabel ? <span className="text-xs text-muted-foreground">{garageLabel}</span> : null}
        </>
      )}
    </UnitActionsMenu>
  )
}

function FloorActionsMenu({
  floor,
  selected,
  onSelectUnit,
  onExpand,
  copiedFloor,
  onCopyFloor,
  children,
}: {
  floor: StackFloor
  selected: boolean
  onSelectUnit: (unitKey: string) => void
  onExpand: () => void
  copiedFloor: FloorClipboard | null
  onCopyFloor: () => void
  children: (menu: ReactNode) => ReactNode
}) {
  const { actions, meta } = useStructureEditor()
  const tower = meta.selectedTower
  const category = meta.category ?? 'mixed'
  const onlyFloor = (tower?.floors.length ?? 0) <= 1
  const hall = floor.kind === 'hall'
  const lockedGround = floor.number === 0
  const [confirming, setConfirming] = useState(false)

  function focusCreated(next: StackTower) {
    actions.updateTower(next)
    onExpand()
    const created = next.floors.find((item) => item.number === floor.number)?.units.at(-1)

    if (created) {
      onSelectUnit(created.key)
    }
  }

  function addUnit() {
    if (!tower || hall) {
      return
    }

    focusCreated(resizeFloorUnits(tower, floor.number, floor.units.length + 1))
  }

  function addRole(role: UnitRole) {
    if (!tower || !hall) {
      return
    }

    focusCreated(appendFloorUnit(tower, floor.number, role))
  }

  const garageFloor = floor.kind === 'garage' || (tower != null && isBelowEntranceHall(floor.number, tower.floors))
  const addActions = hall
    ? hallAddEntries(category).map((entry) => ({
        key: entry.role,
        label: entry.label,
        icon: entry.icon,
        run: () => addRole(entry.role),
      }))
    : [
        {
          key: 'unit',
          label: garageFloor ? 'Adicionar garagem' : 'Adicionar unidade',
          icon: garageFloor ? CarIcon : HomeIcon,
          run: addUnit,
        },
      ]

  function duplicate(direction: 'above' | 'below') {
    if (!tower) {
      return
    }

    actions.updateTower(duplicateFloor(tower, floor.number, direction))
    actions.selectFloor(duplicateFloorInsertNumber(floor.number, direction))
  }

  function pasteFloor() {
    if (!tower || copiedFloor == null) {
      return
    }

    actions.updateTower(pasteFloorCharacteristics(tower, floor.number, copiedFloor))
    onExpand()
  }

  function toggleSellable() {
    if (!tower) {
      return
    }

    actions.updateTower(setFloorNotSellable(tower, floor.number, floor.notSellable !== true))
  }

  const sellableLabel = floor.notSellable ? 'Marcar como vendável' : 'Marcar como não vendável'

  function remove() {
    if (!tower || onlyFloor || lockedGround) {
      return
    }

    const next = removeFloor(tower, floor.number)
    actions.updateTower(next)

    if (!selected) {
      return
    }

    const fallback = next.floors[next.floors.length - 1]

    if (fallback) {
      actions.selectFloor(fallback.number)
    }
  }

  return (
    <>
    <ContextMenu>
      <ContextMenuTrigger className="block w-full">
        {children(
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Ações do pavimento ${floor.number}`} />
              }
            >
              <EllipsisVerticalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuGroup>
                {addActions.map((action) => {
                  const Icon = action.icon

                  return (
                    <DropdownMenuItem key={action.key} onClick={action.run}>
                      <Icon />
                      {action.label}
                    </DropdownMenuItem>
                  )
                })}
                <DropdownMenuItem onClick={() => duplicate('above')}>
                  <ArrowUpIcon />
                  Duplicar pavimento acima
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => duplicate('below')}>
                  <ArrowDownIcon />
                  Duplicar pavimento abaixo
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onCopyFloor}>
                  <ClipboardCopyIcon />
                  Copiar características do pavimento
                </DropdownMenuItem>
                <DropdownMenuItem disabled={copiedFloor == null} onClick={pasteFloor}>
                  <ClipboardPasteIcon />
                  Colar características do pavimento
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={toggleSellable}>
                  <BanIcon />
                  {sellableLabel}
                </DropdownMenuItem>
                {lockedGround ? null : (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" disabled={onlyFloor} onClick={() => setConfirming(true)}>
                      <Trash2Icon />
                      Remover pavimento
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>,
        )}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-64">
        <ContextMenuGroup>
          {addActions.map((action) => {
            const Icon = action.icon

            return (
              <ContextMenuItem key={action.key} onClick={action.run}>
                <Icon />
                {action.label}
              </ContextMenuItem>
            )
          })}
          <ContextMenuItem onClick={() => duplicate('above')}>
            <ArrowUpIcon />
            Duplicar pavimento acima
          </ContextMenuItem>
          <ContextMenuItem onClick={() => duplicate('below')}>
            <ArrowDownIcon />
            Duplicar pavimento abaixo
          </ContextMenuItem>
          <ContextMenuItem onClick={onCopyFloor}>
            <ClipboardCopyIcon />
            Copiar características do pavimento
          </ContextMenuItem>
          <ContextMenuItem disabled={copiedFloor == null} onClick={pasteFloor}>
            <ClipboardPasteIcon />
            Colar características do pavimento
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={toggleSellable}>
            <BanIcon />
            {sellableLabel}
          </ContextMenuItem>
          {lockedGround ? null : (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem variant="destructive" disabled={onlyFloor} onClick={() => setConfirming(true)}>
                <Trash2Icon />
                Remover pavimento
              </ContextMenuItem>
            </>
          )}
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
    <ConfirmRemovalDialog
      open={confirming}
      title={`Remover ${floorLabel(floor.number)}?`}
      description="O pavimento e as unidades dele saem da estrutura."
      onOpenChange={setConfirming}
      onConfirm={remove}
    />
  </>
  )
}

function UnitActionsMenu({
  floor,
  unit,
  copiedCharacteristics,
  onSelectUnit,
  onCopyCharacteristics,
  triggerClassName = 'block w-fit',
  render,
  children,
}: {
  floor: StackFloor
  unit: StackUnit
  copiedCharacteristics: Partial<StackUnit> | null
  onSelectUnit: (unitKey: string) => void
  onCopyCharacteristics: () => void
  triggerClassName?: string
  render?: ReactElement
  children: (menu: ReactNode) => ReactNode
}) {
  const { actions, meta } = useStructureEditor()
  const tower = meta.selectedTower
  const onlyUnit = floor.kind !== 'hall' && floor.units.length <= 1
  const [confirming, setConfirming] = useState(false)
  const noun = 'unidade'

  function duplicate() {
    if (!tower) {
      return
    }

    const next = duplicateUnit(tower, floor.number, unit.key)
    actions.updateTower(next)
    const created = next.floors.find((item) => item.number === floor.number)?.units.at(-1)

    if (created) {
      onSelectUnit(created.key)
    }
  }

  function paste() {
    if (!copiedCharacteristics) {
      return
    }

    actions.updateUnit(unit.key, copiedCharacteristics)
    onSelectUnit(unit.key)
  }

  const inherited = floor.notSellable === true

  function toggleSellable() {
    if (!tower || inherited) {
      return
    }

    actions.updateTower(setUnitNotSellable(tower, floor.number, unit.key, unit.notSellable !== true))
    onSelectUnit(unit.key)
  }

  const sellableLabel = inherited
    ? 'Não vendável pelo pavimento'
    : unit.notSellable
      ? 'Marcar como vendável'
      : 'Marcar como não vendável'

  function remove() {
    if (!tower || onlyUnit) {
      return
    }

    actions.updateTower(removeUnit(tower, floor.number, unit.key))
  }

  return (
    <>
    <ContextMenu>
      <ContextMenuTrigger className={triggerClassName} render={render}>
        {children(
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="ghost" size="icon-xs" aria-label={`Ações da unidade ${unit.code}`} />}
            >
              <EllipsisVerticalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={duplicate}>
                  <CopyPlusIcon />
                  Duplicar unidade
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onCopyCharacteristics}>
                  <ClipboardCopyIcon />
                  Copiar características da unidade
                </DropdownMenuItem>
                <DropdownMenuItem disabled={copiedCharacteristics == null} onClick={paste}>
                  <ClipboardPasteIcon />
                  Colar características
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={inherited} onClick={toggleSellable}>
                  <BanIcon />
                  {sellableLabel}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" disabled={onlyUnit} onClick={() => setConfirming(true)}>
                  <Trash2Icon />
                  Remover unidade
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>,
        )}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-72">
        <ContextMenuGroup>
          <ContextMenuItem onClick={duplicate}>
            <CopyPlusIcon />
            Duplicar unidade
          </ContextMenuItem>
          <ContextMenuItem onClick={onCopyCharacteristics}>
            <ClipboardCopyIcon />
            Copiar características da unidade
          </ContextMenuItem>
          <ContextMenuItem disabled={copiedCharacteristics == null} onClick={paste}>
            <ClipboardPasteIcon />
            Colar características
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem disabled={inherited} onClick={toggleSellable}>
            <BanIcon />
            {sellableLabel}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem variant="destructive" disabled={onlyUnit} onClick={() => setConfirming(true)}>
            <Trash2Icon />
            Remover unidade
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
    <ConfirmRemovalDialog
      open={confirming}
      title={`Remover ${noun} ${unit.code}?`}
      description={`A ${noun} ${unit.code} sai deste pavimento.`}
      onOpenChange={setConfirming}
      onConfirm={remove}
    />
    </>
  )
}
