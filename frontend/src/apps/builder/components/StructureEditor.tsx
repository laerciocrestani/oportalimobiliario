import { useState, type ReactNode } from 'react'
import {
  AppWindowIcon,
  BathIcon,
  BedDoubleIcon,
  BedIcon,
  CalendarIcon,
  ChevronDownIcon,
  CircleDollarSignIcon,
  CompassIcon,
  DropletsIcon,
  FenceIcon,
  Grid2x2Icon,
  HashIcon,
  PanelTopIcon,
  PencilIcon,
  RulerIcon,
  SunIcon,
  SunriseIcon,
  type LucideIcon,
} from 'lucide-react'
import {
  clonePreview,
  addFloor,
  isBelowEntranceHall,
  removeFloor,
  removeUnit,
  setReferenceFloor,
  floorKindLabel,
  floorLabel,
  floorsTopToBottom,
  resizeFloorUnits,
  floorUnitTypeLabel,
  type SkeletonInput,
  type StackCategory,
  type StackFloor,
  type StackTower,
  type StackUnit,
} from '@/apps/builder/lib/floor-stack'
import type { FloorKind, FloorUnitType } from '@/lib/api'
import {
  StructureEditorContext,
  useStructureEditor,
  type StructureEditorActions,
  type StructureEditorMeta,
  type StructureEditorState,
} from '@/apps/builder/components/structure-editor-context'
import { ConfirmRemovalDialog } from '@/apps/builder/components/ConfirmRemovalDialog'
import { BuildingWizardEnumSelect } from '@/apps/builder/components/BuildingWizardEnumSelect'
import { FloorPerspective } from '@/apps/builder/components/FloorPerspective'
import {
  CEILING_OPTIONS,
  FLOORING_OPTIONS,
  OPENING_OPTIONS,
  PROPERTY_POSITION_OPTIONS,
  SOLAR_OPTIONS,
  SUN_PERIOD_OPTIONS,
} from '@/apps/builder/lib/unit-spec'
import { canonicalDecimal, canonicalGroupedInteger, formatDecimalMask, formatGroupedInteger, maskInteger } from '@/apps/builder/lib/unit-input-mask'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

export { useStructureEditor } from '@/apps/builder/components/structure-editor-context'

type ProviderProps = {
  state: StructureEditorState
  actions: StructureEditorActions
  meta: StructureEditorMeta
  children: ReactNode
}

function StructureEditorProvider({ state, actions, meta, children }: ProviderProps) {
  return <StructureEditorContext value={{ state, actions, meta }}>{children}</StructureEditorContext>
}

function clampCount(value: number, min: number, max: number): number {
  if (Number.isNaN(value) || value < min) {
    return min
  }

  return Math.min(max, value)
}

function StructureEditorSkeleton({
  open: openProp,
  onOpenChange,
  showTrigger = true,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  showTrigger?: boolean
} = {}) {
  const { state, actions, meta } = useStructureEditor()
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = openProp ?? uncontrolledOpen

  function setOpen(next: boolean) {
    onOpenChange?.(next)

    if (openProp === undefined) {
      setUncontrolledOpen(next)
    }
  }

  function update(field: keyof SkeletonInput, min: number, max: number, raw: string) {
    actions.setSkeleton({ [field]: clampCount(Number(raw), min, max) })
  }

  function generate() {
    actions.generateSkeleton()
    setOpen(false)
  }

  return (
    <>
      {showTrigger ? (
        <Button type="button" variant="outline" className="ml-auto" onClick={() => setOpen(true)}>
          <PencilIcon data-icon="inline-start" />
          Esqueleto do prédio
        </Button>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Esqueleto do prédio</DialogTitle>
            <DialogDescription>
              Informe a quantidade de pavimentos e de subsolos. Cada pavimento nasce com uma unidade.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            {meta.singleTower ? null : (
              <Field>
                <FieldLabel htmlFor="structure-tower-count">Torres</FieldLabel>
                <Input
                  id="structure-tower-count"
                  type="number"
                  min={1}
                  max={26}
                  value={state.skeleton.towerCount}
                  onChange={(event) => update('towerCount', 1, 26, event.target.value)}
                />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="structure-floors-above">Qtd pavimentos</FieldLabel>
              <Input
                id="structure-floors-above"
                type="number"
                min={0}
                max={80}
                value={state.skeleton.floorsAbove}
                onChange={(event) => update('floorsAbove', 0, 80, event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="structure-basements">Qtd subsolos</FieldLabel>
              <Input
                id="structure-basements"
                type="number"
                min={0}
                max={20}
                value={state.skeleton.basementCount}
                onChange={(event) => update('basementCount', 0, 20, event.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={generate}>
              Gerar esqueleto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function StructureEditorTowerTabs() {
  const { state, actions } = useStructureEditor()

  if (state.towers.length === 0) {
    return null
  }

  const selected = state.towers[state.selectedTowerIndex] ?? state.towers[0]

  return (
    <Tabs value={selected.key} onValueChange={(key) => {
      const index = state.towers.findIndex((tower) => tower.key === key)
      actions.selectTower(index < 0 ? 0 : index)
    }}>
      <TabsList>
        {state.towers.map((tower) => (
          <TabsTrigger key={tower.key} value={tower.key}>
            {tower.name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

function StructureEditorMirrorPanel() {
  const { state, actions, meta } = useStructureEditor()
  const tower = meta.selectedTower

  if (!tower) {
    return null
  }

  function updateDirection(value: string[]) {
    const direction = value[0]

    if (direction === 'up' || direction === 'down') {
      actions.setMirror({ direction })
    }
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Andar-espelho</CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field>
            <FieldLabel htmlFor="mirror-floor">Andar-espelho</FieldLabel>
            <select
              id="mirror-floor"
              className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none"
              value={state.mirror.referenceNumber}
              onChange={(event) => actions.setMirror({ referenceNumber: Number(event.target.value) })}
            >
              {floorsTopToBottom(tower.floors).map((floor) => (
                <option key={floor.number} value={floor.number}>
                  {floorLabel(floor.number)} · {floorKindLabel(floor.kind)}
                </option>
              ))}
            </select>
          </Field>
          <Field>
            <FieldLabel>Direção</FieldLabel>
            <ToggleGroup
              multiple={false}
              value={[state.mirror.direction]}
              onValueChange={updateDirection}
              variant="outline"
              size="sm"
            >
              <ToggleGroupItem value="up">Acima</ToggleGroupItem>
              <ToggleGroupItem value="down">Abaixo</ToggleGroupItem>
            </ToggleGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="mirror-from">De</FieldLabel>
            <Input
              id="mirror-from"
              type="number"
              value={state.mirror.from}
              onChange={(event) => actions.setMirror({ from: Number(event.target.value) })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="mirror-to">Até</FieldLabel>
            <Input
              id="mirror-to"
              type="number"
              value={state.mirror.to}
              onChange={(event) => actions.setMirror({ to: Number(event.target.value) })}
            />
          </Field>
        </FieldGroup>
        <Button type="button" className="mt-4" onClick={actions.cloneMirror}>
          Clonar
        </Button>
      </CardContent>
    </Card>
  )
}

function RemoveUnitButton({ unitKey }: { unitKey: string }) {
  const { actions, meta } = useStructureEditor()
  const floor = meta.selectedFloor
  const tower = meta.selectedTower

  if (!floor || !tower) {
    return null
  }

  const blocked = floor.kind !== 'hall' && floor.units.length <= 1
  const noun = 'unidade'
  const unit = floor.units.find((item) => item.key === unitKey)
  const [confirming, setConfirming] = useState(false)

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={blocked}
        onClick={() => setConfirming(true)}
      >
        Remover {noun}
      </Button>
      <ConfirmRemovalDialog
        open={confirming}
        title={`Remover ${noun} ${unit?.code ?? ''}?`}
        description={`A ${noun} ${unit?.code ?? ''} sai deste pavimento.`}
        onOpenChange={setConfirming}
        onConfirm={() => actions.updateTower(removeUnit(tower, floor.number, unitKey))}
      />
    </>
  )
}

function priceInputLabel(code: string, fixed: boolean): string {
  return fixed ? `Valor (R$) ${code}` : `Valor-base INCC ${code}`
}

function UnitCompetenceField({
  unitKey,
  code,
  priceCompetence,
}: {
  unitKey: string
  code: string
  priceCompetence: string
}) {
  const { actions, meta } = useStructureEditor()

  if (meta.priceMode === 'fixed') {
    return null
  }

  return (
    <Field>
      <FieldLabel htmlFor={`unit-competence-${unitKey}`}>Competência {code}</FieldLabel>
      <Input
        id={`unit-competence-${unitKey}`}
        placeholder="AAAA-MM"
        value={priceCompetence}
        onChange={(event) => actions.updateUnit(unitKey, { priceCompetence: event.target.value })}
      />
    </Field>
  )
}

function LivingUnitDetails({ unit, showRemove = true }: { unit: StackUnit; showRemove?: boolean }) {
  const { actions } = useStructureEditor()

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {showRemove ? (
        <div className="sm:col-span-2 lg:col-span-3">
          <RemoveUnitButton unitKey={unit.key} />
        </div>
      ) : null}
      <Field>
        <FieldLabel htmlFor={`unit-bathrooms-${unit.key}`}>Banheiros {unit.code}</FieldLabel>
        <Input
          id={`unit-bathrooms-${unit.key}`}
          inputMode="numeric"
          value={unit.bathrooms}
          onChange={(event) => actions.updateUnit(unit.key, { bathrooms: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`unit-suites-${unit.key}`}>Suítes {unit.code}</FieldLabel>
        <Input
          id={`unit-suites-${unit.key}`}
          inputMode="numeric"
          value={unit.suites ?? ''}
          onChange={(event) => actions.updateUnit(unit.key, { suites: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`unit-powder-${unit.key}`}>Lavabos {unit.code}</FieldLabel>
        <Input
          id={`unit-powder-${unit.key}`}
          inputMode="numeric"
          value={unit.powderRooms}
          onChange={(event) => actions.updateUnit(unit.key, { powderRooms: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`unit-balconies-${unit.key}`}>Sacadas {unit.code}</FieldLabel>
        <Input
          id={`unit-balconies-${unit.key}`}
          inputMode="numeric"
          value={unit.balconies}
          onChange={(event) => actions.updateUnit(unit.key, { balconies: event.target.value })}
        />
      </Field>
      <UnitCompetenceField unitKey={unit.key} code={unit.code} priceCompetence={unit.priceCompetence} />
      <BuildingWizardEnumSelect
        id={`unit-position-${unit.key}`}
        label={`Posição ${unit.code}`}
        value={unit.propertyPosition}
        emptyLabel="Não informado"
        options={PROPERTY_POSITION_OPTIONS}
        onChange={(propertyPosition) => actions.updateUnit(unit.key, { propertyPosition })}
      />
      <BuildingWizardEnumSelect
        id={`unit-solar-${unit.key}`}
        label={`Sol ${unit.code}`}
        value={unit.solarPosition}
        emptyLabel="Não informado"
        options={SOLAR_OPTIONS}
        onChange={(solarPosition) => actions.updateUnit(unit.key, { solarPosition })}
      />
      <BuildingWizardEnumSelect
        id={`unit-sun-${unit.key}`}
        label={`Período ${unit.code}`}
        value={unit.sunPeriod}
        emptyLabel="Não informado"
        options={SUN_PERIOD_OPTIONS}
        onChange={(sunPeriod) => actions.updateUnit(unit.key, { sunPeriod })}
      />
      <BuildingWizardEnumSelect
        id={`unit-ceiling-${unit.key}`}
        label={`Forro ${unit.code}`}
        value={unit.ceilingType}
        emptyLabel="Não informado"
        options={CEILING_OPTIONS}
        onChange={(ceilingType) => actions.updateUnit(unit.key, { ceilingType })}
      />
      <BuildingWizardEnumSelect
        id={`unit-opening-${unit.key}`}
        label={`Aberturas ${unit.code}`}
        value={unit.openingType}
        emptyLabel="Não informado"
        options={OPENING_OPTIONS}
        onChange={(openingType) => actions.updateUnit(unit.key, { openingType })}
      />
      <BuildingWizardEnumSelect
        id={`unit-flooring-${unit.key}`}
        label={`Piso ${unit.code}`}
        value={unit.flooringType}
        emptyLabel="Não informado"
        options={FLOORING_OPTIONS}
        onChange={(flooringType) => actions.updateUnit(unit.key, { flooringType })}
      />
    </div>
  )
}

function StructureEditorUnitEditor() {
  const floor = useStructureEditor().meta.selectedFloor

  if (!floor || floor.kind === 'hall') {
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      {floor.units.map((unit) => (
        <LivingUnitDetails key={unit.key} unit={unit} />
      ))}
    </div>
  )
}

function StructureEditorGaragePanel() {
  return <StructureEditorUnitEditor />
}

function unitTypeLabel(kind: FloorKind, unitType?: FloorUnitType | null): string {
  if (unitType) {
    return floorUnitTypeLabel(unitType)
  }

  if (kind === 'garage') {
    return 'Unidade'
  }

  if (kind === 'commercial') {
    return 'Loja'
  }

  if (kind === 'hall') {
    return 'Hall'
  }

  return 'Apartamento'
}

function FloorUnitCounter({
  number,
  kind,
  count,
  onChange,
}: {
  number: number
  kind: FloorKind
  count: number
  onChange: (delta: number) => void
}) {
  if (kind === 'hall') {
    if (count === 0) {
      return <p className="text-sm text-muted-foreground">O hall ainda não tem unidades.</p>
    }

    return (
      <p className="text-sm text-muted-foreground">
        {count === 1 ? '1 unidade no hall.' : `${count} unidades no hall.`}
      </p>
    )
  }

  const label = 'Unidades'

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">{label}</span>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(-1)} aria-label={`Diminuir ${label.toLowerCase()}`}>
          −
        </Button>
        <span className="w-6 text-center text-sm">{count}</span>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(1)} aria-label={`Aumentar ${label.toLowerCase()}`}>
          +
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {number < 0 ? 'Subsolo + sequência (S1-01...)' : 'Andar + sequência (101, 102...)'}
      </p>
    </div>
  )
}

function FloorUnitRow({
  unit,
  kind,
  unitType,
  open,
  columnCount,
  onToggle,
}: {
  unit: StackUnit
  kind: FloorKind
  unitType?: FloorUnitType | null
  open: boolean
  columnCount: number
  onToggle: () => void
}) {
  const { actions, meta } = useStructureEditor()
  const fixed = meta.priceMode === 'fixed'

  return (
    <>
      <tr className="border-t">
        <td className="py-2 pr-3">{unit.code}</td>
        <td className="py-2 pr-3">{unitTypeLabel(kind, unitType)}</td>
        <td className="py-2 pr-3">
          <Input
            aria-label={`Área privativa ${unit.code} (m²)`}
            value={unit.areaM2}
            inputMode="decimal"
            className="h-8 min-w-24"
            onChange={(event) => actions.updateUnit(unit.key, { areaM2: event.target.value })}
          />
        </td>
        <td className="py-2 pr-3">
          <Input
            aria-label={`Dormitórios ${unit.code}`}
            value={unit.bedrooms}
            inputMode="numeric"
            className="h-8 w-20"
            onChange={(event) => actions.updateUnit(unit.key, { bedrooms: event.target.value })}
          />
        </td>
        <td className="py-2 pr-3">
          <Input
            aria-label={priceInputLabel(unit.code, fixed)}
            value={unit.priceBase}
            inputMode="decimal"
            className="h-8 min-w-28"
            onChange={(event) => actions.updateUnit(unit.key, { priceBase: event.target.value })}
          />
        </td>
        <td className="py-2 text-right">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={open}
            aria-label={open ? `Ocultar ${unit.code}` : `Detalhes ${unit.code}`}
            onClick={onToggle}
          >
            {open ? 'Ocultar' : 'Detalhes'}
          </Button>
        </td>
      </tr>
      {open ? (
        <tr className="border-t bg-muted/40">
          <td colSpan={columnCount} className="px-1 py-3">
            <LivingUnitDetails unit={unit} />
          </td>
        </tr>
      ) : null}
    </>
  )
}

function parkingUnitFloor(floor: StackFloor, tower: StackTower | null): boolean {
  return floor.kind === 'garage' || (tower != null && isBelowEntranceHall(floor.number, tower.floors))
}

function floorConsumesGarageStock(floor: StackFloor, category?: StackCategory): boolean {
  if (floor.kind === 'residential' || floor.kind === 'commercial') {
    return true
  }

  return floor.kind === 'hall' && (category === 'commercial' || category === 'mixed')
}

function garageSourceFloors(tower: StackTower): StackFloor[] {
  return floorsTopToBottom(tower.floors).filter(
    (item) => item.kind === 'garage' || (item.number === 0 && item.kind === 'hall'),
  )
}

function sortedFloorNumbers(numbers: number[]): number[] {
  return [...new Set(numbers)].toSorted((left, right) => left - right)
}

function restrictedFloorNumber(garageFloorNumber: number | null, stock: number[]): number | null {
  if (garageFloorNumber == null || !stock.includes(garageFloorNumber)) {
    return null
  }

  return garageFloorNumber
}

function spotCodesInStock(tower: StackTower, stock: number[], restrict: number | null): Set<string> {
  const numbers = new Set(restrict == null ? stock : stock.filter((number) => number === restrict))
  const codes = new Set<string>()

  for (const floor of tower.floors) {
    if (!numbers.has(floor.number)) {
      continue
    }

    for (const unit of floor.units) {
      if (unit.role === 'garage' && unit.code.trim() !== '') {
        codes.add(unit.code)
      }
    }
  }

  return codes
}

function reconcileHabitableGarage(unit: StackUnit, tower: StackTower, stock: number[]): StackUnit {
  if (unit.role !== 'habitable') {
    return unit
  }

  if (unit.noGarage) {
    return { ...unit, assignedGarageCodes: [], garageFloorNumber: null }
  }

  const garageFloorNumber = restrictedFloorNumber(unit.garageFloorNumber, stock)
  const allowed = spotCodesInStock(tower, stock, garageFloorNumber)

  return {
    ...unit,
    garageFloorNumber,
    assignedGarageCodes: unit.assignedGarageCodes.filter((code) => allowed.has(code)),
  }
}

function towerWithGarageStock(tower: StackTower, floorNumber: number, stock: number[]): StackTower {
  const garageFloorNumbers = sortedFloorNumbers(stock)

  return {
    ...tower,
    floors: tower.floors.map((item) => {
      if (item.number !== floorNumber) {
        return item
      }

      return {
        ...item,
        garageFloorNumbers,
        units: item.units.map((unit) => reconcileHabitableGarage(unit, tower, garageFloorNumbers)),
      }
    }),
  }
}

type SpotOwner = {
  floorNumber: number
  unitCode: string
}

function spotOwners(tower: StackTower, code: string, exceptUnitKey: string): SpotOwner[] {
  const owners: SpotOwner[] = []

  for (const floor of tower.floors) {
    for (const other of floor.units) {
      if (other.key === exceptUnitKey || other.noGarage || other.role === 'garage') {
        continue
      }

      if (other.assignedGarageCodes.includes(code)) {
        owners.push({ floorNumber: floor.number, unitCode: other.code })
      }
    }
  }

  return owners
}

function spotOwnerLabel(owner: SpotOwner): string {
  return `${floorLabel(owner.floorNumber)}, unidade ${owner.unitCode}`
}

function GarageStockPicker() {
  const { actions, meta } = useStructureEditor()
  const floor = meta.selectedFloor
  const tower = meta.selectedTower

  if (!floor || !tower || !floorConsumesGarageStock(floor, meta.category)) {
    return null
  }

  const selectedFloor = floor
  const selectedTower = tower
  const sources = garageSourceFloors(selectedTower)

  function toggle(number: number, checked: boolean) {
    const next = checked
      ? [...selectedFloor.garageFloorNumbers, number]
      : selectedFloor.garageFloorNumbers.filter((item) => item !== number)

    actions.updateTower(towerWithGarageStock(selectedTower, selectedFloor.number, next))
  }

  return (
    <FieldSet data-garage-floor-numbers={selectedFloor.garageFloorNumbers.join(',')}>
      <FieldLegend variant="label">Vagas de garagem</FieldLegend>
      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum pavimento de garagem nesta torre.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {sources.map((source) => {
            const checked = selectedFloor.garageFloorNumbers.includes(source.number)
            const label = floorLabel(source.number)

            return (
              <button
                key={source.number}
                type="button"
                role="checkbox"
                aria-checked={checked}
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 text-xs font-medium',
                  checked
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-foreground hover:bg-muted',
                )}
                onClick={() => toggle(source.number, !checked)}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
    </FieldSet>
  )
}

function garageSpotGroups(
  tower: StackTower,
  stock: number[],
  unit: StackUnit,
): Array<{ number: number; spots: Array<{ spot: StackUnit; owners: SpotOwner[] }> }> {
  const restrict = restrictedFloorNumber(unit.garageFloorNumber, stock)
  const groups: Array<{ number: number; spots: Array<{ spot: StackUnit; owners: SpotOwner[] }> }> = []

  for (const floor of garageSourceFloors(tower)) {
    if (!stock.includes(floor.number) || (restrict != null && floor.number !== restrict)) {
      continue
    }

    groups.push({
      number: floor.number,
      spots: floor.units.flatMap((spot) => {
        if (spot.role !== 'garage' || spot.code.trim() === '') {
          return []
        }

        return [{ spot, owners: spotOwners(tower, spot.code, unit.key) }]
      }),
    })
  }

  return groups
}

function GarageFloorSpots({
  floorNumber,
  spots,
  assigned,
  onToggle,
}: {
  floorNumber: number
  spots: Array<{ spot: StackUnit; owners: SpotOwner[] }>
  assigned: string[]
  onToggle: (code: string, checked: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const label = floorLabel(floorNumber)
  const panelId = `garage-spots-${floorNumber}`

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Vagas de ${label}`}
        onClick={() => setOpen((current) => !current)}
      >
        {label}
        <ChevronDownIcon
          aria-hidden
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      {open ? (
        <div id={panelId} className="flex flex-wrap gap-2 px-3 pb-3">
          {spots.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma vaga neste pavimento.</p>
          ) : (
            <TooltipProvider>
              {spots.map(({ spot, owners }) => {
                const checked = assigned.includes(spot.code)
                const taken = owners.length > 0
                const hint = owners.map(spotOwnerLabel).join(' · ')
                if (!taken) {
                  return (
                    <button
                      key={spot.key}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      className={cn(
                        'rounded-lg border px-2.5 py-1.5 text-xs font-medium tabular-nums',
                        checked
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card text-foreground hover:bg-muted',
                      )}
                      onClick={() => onToggle(spot.code, !checked)}
                    >
                      {spot.code}
                    </button>
                  )
                }

                return (
                  <Tooltip key={spot.key}>
                    <TooltipTrigger render={<span className="inline-flex" />}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={false}
                        aria-disabled="true"
                        aria-label={`${spot.code}. ${hint}`}
                        className="cursor-not-allowed rounded-lg border border-border bg-muted px-2.5 py-1.5 text-xs font-medium text-muted-foreground tabular-nums"
                        onClick={(event) => event.preventDefault()}
                      >
                        {spot.code}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{hint}</TooltipContent>
                  </Tooltip>
                )
              })}
            </TooltipProvider>
          )}
        </div>
      ) : null}
    </div>
  )
}

function HabitableGarageFields({ unit }: { unit: StackUnit }) {
  const { actions, meta } = useStructureEditor()
  const floor = meta.selectedFloor
  const tower = meta.selectedTower

  if (!floor || !tower || unit.role !== 'habitable') {
    return null
  }

  const selectedFloor = floor
  const selectedTower = tower
  const stock = selectedFloor.garageFloorNumbers
  const restrict = restrictedFloorNumber(unit.garageFloorNumber, stock)
  const groups = garageSpotGroups(selectedTower, stock, unit)
  const sources = garageSourceFloors(selectedTower).filter((item) => stock.includes(item.number))

  function setNoGarage(enabled: boolean) {
    if (enabled) {
      actions.updateUnit(unit.key, {
        noGarage: true,
        assignedGarageCodes: [],
        garageFloorNumber: null,
      })
      return
    }

    actions.updateUnit(unit.key, { noGarage: false })
  }

  function toggleSpot(code: string, checked: boolean) {
    const allowed = spotCodesInStock(selectedTower, stock, restrict)

    if (checked && (!allowed.has(code) || spotOwners(selectedTower, code, unit.key).length > 0)) {
      return
    }

    const assignedGarageCodes = checked
      ? [...unit.assignedGarageCodes.filter((item) => item !== code), code]
      : unit.assignedGarageCodes.filter((item) => item !== code)

    actions.updateUnit(unit.key, { assignedGarageCodes })
  }

  function setRestrict(raw: string) {
    const garageFloorNumber = raw === '' ? null : Number(raw)

    if (garageFloorNumber != null && !stock.includes(garageFloorNumber)) {
      return
    }

    const allowed = spotCodesInStock(selectedTower, stock, garageFloorNumber)

    actions.updateUnit(unit.key, {
      garageFloorNumber,
      assignedGarageCodes: unit.assignedGarageCodes.filter((code) => allowed.has(code)),
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <Field orientation="horizontal">
        <FieldLabel htmlFor={`no-garage-${unit.key}`}>Sem unidade de garagem</FieldLabel>
        <Switch
          id={`no-garage-${unit.key}`}
          checked={unit.noGarage}
          onCheckedChange={(checked) => setNoGarage(checked)}
        />
      </Field>
      {unit.noGarage ? null : (
        <Field>
          <FieldLabel htmlFor={`garage-restrict-${unit.key}`}>Restringir ao pavimento</FieldLabel>
          <select
            id={`garage-restrict-${unit.key}`}
            className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none"
            value={restrict == null ? '' : String(restrict)}
            onChange={(event) => setRestrict(event.target.value)}
          >
            <option value="">Todas as vagas de garagem</option>
            {sources.map((source) => (
              <option key={source.number} value={source.number}>
                {floorLabel(source.number)}
              </option>
            ))}
          </select>
        </Field>
      )}
      {unit.noGarage ? null : (
        <div
          className="flex flex-col gap-2"
          role="group"
          aria-label="Anexar vagas de garagem"
          data-assigned-codes={unit.assignedGarageCodes.join(',')}
        >
          <p className="text-sm font-medium">Anexar vagas de garagem</p>
          {groups.map((group) => (
            <GarageFloorSpots
              key={group.number}
              floorNumber={group.number}
              spots={group.spots}
              assigned={unit.assignedGarageCodes}
              onToggle={toggleSpot}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function UnitTextField({
  id,
  label,
  icon: Icon,
  value,
  mask,
  placeholder,
  onChange,
}: {
  id: string
  label: string
  icon: LucideIcon
  value: string
  mask: 'integer' | 'area' | 'money' | 'quantity' | 'text'
  placeholder?: string
  onChange: (value: string) => void
}) {
  const labelNode = (
    <FieldLabel htmlFor={id} className="items-center">
      <Icon className="size-3.5 text-muted-foreground" aria-hidden />
      {label}
    </FieldLabel>
  )

  if (mask === 'area' || mask === 'money') {
    return (
      <Field>
        {labelNode}
        <InputGroup>
          {mask === 'money' ? <InputGroupAddon align="inline-start">R$</InputGroupAddon> : null}
          <InputGroupInput
            id={id}
            inputMode="decimal"
            value={formatDecimalMask(value)}
            onChange={(event) => onChange(canonicalDecimal(event.target.value))}
          />
          {mask === 'area' ? <InputGroupAddon align="inline-end">m²</InputGroupAddon> : null}
        </InputGroup>
      </Field>
    )
  }

  const shown = mask === 'integer' ? maskInteger(value) : mask === 'quantity' ? formatGroupedInteger(value) : value

  return (
    <Field>
      {labelNode}
      <Input
        id={id}
        inputMode={mask === 'text' ? 'text' : 'numeric'}
        placeholder={placeholder}
        value={shown}
        onChange={(event) => {
          const next = event.target.value

          if (mask === 'integer') {
            onChange(maskInteger(next))
            return
          }

          if (mask === 'quantity') {
            onChange(canonicalGroupedInteger(next))
            return
          }

          onChange(next)
        }}
      />
    </Field>
  )
}

function UnitPriceField({ unit }: { unit: StackUnit }) {
  const { actions, meta } = useStructureEditor()
  const fixed = meta.priceMode === 'fixed'

  return (
    <UnitTextField
      id={`side-price-${unit.key}`}
      icon={CircleDollarSignIcon}
      label={fixed ? 'Valor' : 'Valor (INCC)'}
      value={unit.priceBase}
      mask={fixed ? 'money' : 'quantity'}
      onChange={(priceBase) => actions.updateUnit(unit.key, { priceBase })}
    />
  )
}

function ParkingUnitFields({ unit }: { unit: StackUnit }) {
  const { actions } = useStructureEditor()

  return (
    <div className="grid grid-cols-2 gap-3">
      <UnitTextField
        id={`side-area-${unit.key}`}
        icon={RulerIcon}
        label="Área privativa"
        value={unit.areaM2}
        mask="area"
        onChange={(areaM2) => actions.updateUnit(unit.key, { areaM2 })}
      />
      <UnitPriceField unit={unit} />
    </div>
  )
}

function LivingUnitFields({ unit }: { unit: StackUnit }) {
  const { actions, meta } = useStructureEditor()
  const [moreOpen, setMoreOpen] = useState(false)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <UnitTextField
          id={`side-area-${unit.key}`}
          icon={RulerIcon}
          label="Área privativa"
          value={unit.areaM2}
          mask="area"
          onChange={(areaM2) => actions.updateUnit(unit.key, { areaM2 })}
        />
        <UnitTextField
          id={`side-bedrooms-${unit.key}`}
          icon={BedIcon}
          label="Dormitórios"
          value={unit.bedrooms}
          mask="integer"
          onChange={(bedrooms) => actions.updateUnit(unit.key, { bedrooms })}
        />
        <UnitTextField
          id={`side-bathrooms-${unit.key}`}
          icon={BathIcon}
          label="Banheiros"
          value={unit.bathrooms}
          mask="integer"
          onChange={(bathrooms) => actions.updateUnit(unit.key, { bathrooms })}
        />
        <UnitTextField
          id={`side-suites-${unit.key}`}
          icon={BedDoubleIcon}
          label="Suítes"
          value={unit.suites ?? ''}
          mask="integer"
          onChange={(suites) => actions.updateUnit(unit.key, { suites })}
        />
        <UnitTextField
          id={`side-powder-${unit.key}`}
          icon={DropletsIcon}
          label="Lavabos"
          value={unit.powderRooms}
          mask="integer"
          onChange={(powderRooms) => actions.updateUnit(unit.key, { powderRooms })}
        />
        <UnitPriceField unit={unit} />
      </div>
      <button
        type="button"
        aria-expanded={moreOpen}
        className="flex w-full items-center gap-3 text-xs font-medium tracking-wide text-muted-foreground"
        onClick={() => setMoreOpen((open) => !open)}
      >
        <span className="h-px flex-1 bg-border" />
        MAIS
        <ChevronDownIcon aria-hidden className={cn('size-3.5 transition-transform', moreOpen && 'rotate-180')} />
        <span className="h-px flex-1 bg-border" />
      </button>
      <div
        id={`unit-more-${unit.key}`}
        inert={moreOpen ? undefined : true}
        aria-hidden={moreOpen ? undefined : true}
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
          moreOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden">
          <div className="grid grid-cols-2 gap-3">
            <UnitTextField
              id={`side-balconies-${unit.key}`}
              icon={FenceIcon}
              label="Sacadas"
              value={unit.balconies}
              mask="integer"
              onChange={(balconies) => actions.updateUnit(unit.key, { balconies })}
            />
            {meta.priceMode === 'fixed' ? null : (
              <UnitTextField
                id={`side-competence-${unit.key}`}
                icon={CalendarIcon}
                label="Competência"
                value={unit.priceCompetence}
                mask="text"
                placeholder="AAAA-MM"
                onChange={(priceCompetence) => actions.updateUnit(unit.key, { priceCompetence })}
              />
            )}
            <BuildingWizardEnumSelect
              id={`side-position-${unit.key}`}
              icon={CompassIcon}
              label="Posição"
              value={unit.propertyPosition}
              emptyLabel="Não informado"
              options={PROPERTY_POSITION_OPTIONS}
              onChange={(propertyPosition) => actions.updateUnit(unit.key, { propertyPosition })}
            />
            <BuildingWizardEnumSelect
              id={`side-solar-${unit.key}`}
              icon={SunIcon}
              label="Sol"
              value={unit.solarPosition}
              emptyLabel="Não informado"
              options={SOLAR_OPTIONS}
              onChange={(solarPosition) => actions.updateUnit(unit.key, { solarPosition })}
            />
            <BuildingWizardEnumSelect
              id={`side-sun-${unit.key}`}
              icon={SunriseIcon}
              label="Período"
              value={unit.sunPeriod}
              emptyLabel="Não informado"
              options={SUN_PERIOD_OPTIONS}
              onChange={(sunPeriod) => actions.updateUnit(unit.key, { sunPeriod })}
            />
            <BuildingWizardEnumSelect
              id={`side-ceiling-${unit.key}`}
              icon={PanelTopIcon}
              label="Forro"
              value={unit.ceilingType}
              emptyLabel="Não informado"
              options={CEILING_OPTIONS}
              onChange={(ceilingType) => actions.updateUnit(unit.key, { ceilingType })}
            />
            <BuildingWizardEnumSelect
              id={`side-opening-${unit.key}`}
              icon={AppWindowIcon}
              label="Aberturas"
              value={unit.openingType}
              emptyLabel="Não informado"
              options={OPENING_OPTIONS}
              onChange={(openingType) => actions.updateUnit(unit.key, { openingType })}
            />
            <BuildingWizardEnumSelect
              id={`side-flooring-${unit.key}`}
              icon={Grid2x2Icon}
              label="Piso"
              value={unit.flooringType}
              emptyLabel="Não informado"
              options={FLOORING_OPTIONS}
              onChange={(flooringType) => actions.updateUnit(unit.key, { flooringType })}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function StructureEditorSelectedUnit({ unit }: { unit: StackUnit | null }) {
  const { actions, meta } = useStructureEditor()
  const floor = meta.selectedFloor

  if (!unit || !floor || floor.units.some((item) => item.key === unit.key) === false) {
    return (
      <Card size="sm" className="md:sticky md:top-4">
        <CardHeader>
          <CardTitle>Unidade</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Selecione uma unidade no pavimento.</p>
        </CardContent>
      </Card>
    )
  }

  const parking = unit.role === 'garage' || parkingUnitFloor(floor, meta.selectedTower)

  return (
    <Card size="sm" className="md:sticky md:top-4">
      <CardHeader>
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <HashIcon className="size-3.5" aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            id={`side-code-${unit.key}`}
            aria-label="Unidade"
            value={unit.code}
            onChange={(event) => actions.updateUnit(unit.key, { code: event.target.value })}
          />
        </InputGroup>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {parking ? <ParkingUnitFields key={unit.key} unit={unit} /> : <LivingUnitFields key={unit.key} unit={unit} />}
        {unit.role === 'habitable' ? <HabitableGarageFields unit={unit} /> : null}
      </CardContent>
    </Card>
  )
}

function StructureEditorFloorWorkspace({
  diagram = true,
  showUnitTable = true,
}: {
  diagram?: boolean
  showUnitTable?: boolean
} = {}) {
  const { state, actions, meta } = useStructureEditor()
  const floor = meta.selectedFloor
  const tower = meta.selectedTower
  const [openUnitKey, setOpenUnitKey] = useState<string | null>(null)
  const [cloning, setCloning] = useState(false)
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const preview = tower ? clonePreview(tower, state.mirror.referenceNumber, state.mirror) : []

  function defineModel() {
    if (!tower || !floor) {
      return
    }

    actions.updateTower(setReferenceFloor(tower, floor.number))
    actions.setMirror({ referenceNumber: floor.number })
  }

  function remove() {
    if (!tower || !floor || tower.floors.length <= 1) {
      return
    }

    const next = removeFloor(tower, floor.number)
    actions.updateTower(next)
    const fallback = next.floors[next.floors.length - 1]

    if (fallback) {
      actions.selectFloor(fallback.number)
    }
  }

  function add(where: 'above' | 'basement') {
    if (!tower) {
      return
    }

    const next = addFloor(tower, where)
    actions.updateTower(next)
    const created = next.floors.find((item) => !tower.floors.some((current) => current.number === item.number))

    if (created) {
      actions.selectFloor(created.number)
    }
  }

  function changeCount(delta: number) {
    if (!tower || !floor) {
      return
    }

    actions.updateTower(resizeFloorUnits(tower, floor.number, floor.units.length + delta))
  }

  function setCloneQuantity(quantity: number) {
    if (!tower) {
      return
    }

    const reference = tower.floors.find((item) => item.number === state.mirror.referenceNumber)

    if (!reference) {
      return
    }

    const candidates = tower.floors
      .filter(
        (item) =>
          item.kind === reference.kind &&
          (state.mirror.direction === 'up'
            ? item.number > reference.number
            : item.number < reference.number),
      )
      .toSorted((left, right) =>
        state.mirror.direction === 'up' ? left.number - right.number : right.number - left.number,
      )
      .slice(0, Math.max(1, quantity))

    if (candidates.length === 0) {
      return
    }

    const numbers = candidates.map((item) => item.number)
    actions.setMirror({ from: Math.min(...numbers), to: Math.max(...numbers) })
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="border-dashed"
          disabled={!tower}
          onClick={() => add('above')}
        >
          Adicionar pavimento
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={!tower} onClick={() => add('basement')}>
          Adicionar subsolo
        </Button>
      </div>
      {tower ? (
        <div className={cn('grid items-start gap-4', diagram && 'lg:grid-cols-[22rem_minmax(0,1fr)]')}>
          {diagram ? (
            <FloorPerspective
              className="lg:sticky lg:top-4"
              floors={tower.floors}
              selectedNumber={state.selectedFloorNumber}
              onSelect={actions.selectFloor}
            />
          ) : null}
          <Card size="sm">
        <CardHeader>
          <CardTitle>{floor ? floorLabel(floor.number) : 'Pavimento'}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {floor ? (
            <p className="text-sm text-muted-foreground">
              {floorKindLabel(floor.kind)} · {floor.units.length === 1 ? '1 unidade' : `${floor.units.length} unidades`}
              {floor.customized ? ' · exceção' : ''}
              {tower?.referenceFloor === floor.number ? ' · pavimento-modelo' : ''}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Gere o esqueleto e escolha um pavimento.</p>
          )}
          {floor ? (
            <FloorUnitCounter
              number={floor.number}
              kind={floor.kind}
              count={floor.units.length}
              onChange={changeCount}
            />
          ) : null}
          <GarageStockPicker />
          {showUnitTable && floor && floor.units.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr>
                    <th className="py-1 font-medium">Código</th>
                    <th className="py-1 font-medium">Tipo</th>
                    <th className="py-1 font-medium">Área</th>
                    <th className="py-1 font-medium">Dormitórios</th>
                    <th className="py-1 font-medium">{meta.priceMode === 'fixed' ? 'Valor' : 'Valor-base'}</th>
                    <th className="py-1">
                      <span className="sr-only">Detalhes</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {floor.units.map((unit) => (
                    <FloorUnitRow
                      key={unit.key}
                      unit={unit}
                      kind={floor.kind}
                      unitType={floor.unitType}
                      open={openUnitKey === unit.key}
                      columnCount={6}
                      onToggle={() =>
                        setOpenUnitKey((current) => (current === unit.key ? null : unit.key))
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!floor || tower?.referenceFloor === floor.number}
              onClick={defineModel}
            >
              Definir como modelo
            </Button>
            <Button type="button" disabled={!floor} onClick={() => setCloning(true)}>
              Clonar pavimento
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!floor || (tower?.floors.length ?? 0) <= 1}
              onClick={() => setConfirmingRemoval(true)}
            >
              Remover pavimento
            </Button>
          </div>
        </CardContent>
      </Card>
        </div>
      ) : (
        <Card size="sm">
          <CardHeader>
            <CardTitle>Pavimento</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Gere o esqueleto e escolha um pavimento.</p>
          </CardContent>
        </Card>
      )}
      <Dialog open={cloning} onOpenChange={setCloning}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Clonar pavimento</DialogTitle>
            <DialogDescription>
              Replique o modelo com todas as unidades e suas características.
            </DialogDescription>
          </DialogHeader>
          {tower && floor ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                <div>
                  <p className="text-sm font-medium">
                    {floorLabel(state.mirror.referenceNumber)} · {floorKindLabel(
                      tower.floors.find((item) => item.number === state.mirror.referenceNumber)?.kind ?? floor.kind,
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">Pavimento-modelo</p>
                </div>
                <Badge variant="secondary">Pavimento-modelo</Badge>
              </div>
              <FloorPerspective floors={tower.floors} />
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={state.mirror.direction === 'up'}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-left text-sm',
                    state.mirror.direction === 'up' ? 'border-primary ring-2 ring-primary/30' : 'border-border',
                  )}
                  onClick={() => actions.setMirror({ direction: 'up' })}
                >
                  <span className="block font-medium">Para cima</span>
                  <span className="block text-xs text-muted-foreground">Acima do modelo, níveis crescentes</span>
                </button>
                <button
                  type="button"
                  aria-pressed={state.mirror.direction === 'down'}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-left text-sm',
                    state.mirror.direction === 'down' ? 'border-primary ring-2 ring-primary/30' : 'border-border',
                  )}
                  onClick={() => actions.setMirror({ direction: 'down' })}
                >
                  <span className="block font-medium">Para baixo</span>
                  <span className="block text-xs text-muted-foreground">Abaixo do modelo, níveis decrescentes</span>
                </button>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">Quantidade de pavimentos *</span>
                <Button type="button" variant="outline" size="sm" onClick={() => setCloneQuantity(preview.length - 1)}>
                  −
                </Button>
                <span className="w-6 text-center text-sm">{preview.length}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => setCloneQuantity(preview.length + 1)}>
                  +
                </Button>
              </div>
              {preview.length > 0 ? (
                <table className="w-full text-sm">
                  <thead className="text-left text-muted-foreground">
                    <tr>
                      <th className="py-1 font-medium">Novo pavimento</th>
                      <th className="py-1 font-medium">Numeração automática</th>
                      <th className="py-1 font-medium">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row) => (
                      <tr key={row.number} className="border-t">
                        <td className="py-1">{floorLabel(row.number)}</td>
                        <td className="py-1">{row.codes}</td>
                        <td className="py-1">
                          {row.situation === 'Cópia' ? 'Livre' : row.situation === 'Exceção' ? 'Ocupado' : 'Outro tipo'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhum destino nessa direção.</p>
              )}
              <Alert>
                <AlertTitle>Nenhum pavimento existente será sobrescrito</AlertTitle>
                <AlertDescription>
                  Destinos ocupados e de outro tipo ficam protegidos. Hall e garagem já existentes não são substituídos.
                </AlertDescription>
              </Alert>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCloning(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={preview.length === 0}
              onClick={() => {
                actions.cloneMirror()
                setCloning(false)
              }}
            >
              Clonar {preview.length} pavimentos
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmRemovalDialog
        open={confirmingRemoval}
        title={floor ? `Remover ${floorLabel(floor.number)}?` : 'Remover pavimento?'}
        description="O pavimento e as unidades dele saem da estrutura."
        onOpenChange={setConfirmingRemoval}
        onConfirm={remove}
      />
    </div>
  )
}

export const StructureEditor = {
  Provider: StructureEditorProvider,
  Skeleton: StructureEditorSkeleton,
  TowerTabs: StructureEditorTowerTabs,
  FloorWorkspace: StructureEditorFloorWorkspace,
  GarageStock: GarageStockPicker,
  SelectedUnit: StructureEditorSelectedUnit,
  MirrorPanel: StructureEditorMirrorPanel,
  UnitEditor: StructureEditorUnitEditor,
  GaragePanel: StructureEditorGaragePanel,
}
