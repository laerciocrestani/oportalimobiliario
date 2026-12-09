import { BrokerBuildingInfoPanel } from '@/apps/broker/components/BrokerBuildingInfoPanel'
import { BrokerBuildingMap } from '@/apps/broker/components/BrokerBuildingMap'
import { BrokerPreHoldDialog } from '@/apps/broker/components/BrokerPreHoldDialog'
import { BrokerReservationDialog } from '@/apps/broker/components/BrokerReservationDialog'
import { ReservationMessagesDialog } from '@/apps/builder/components/ReservationMessagesDialog'
import { commercialFormLabel } from '@/apps/builder/lib/building-card'
import { ReservationCancelDialog } from '@/components/reservations/ReservationCancelDialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  groupUnitsByFloor,
  rowTitle,
  type BrokerFloorRow,
} from '@/apps/broker/lib/broker-floor-rows'
import type { BuildingWithUnits } from '@/apps/broker/lib/group-units-by-building'
import { brokerApi, ApiRequestError, type BuildingFormKind, type FloorKind, type GarageUnit, type Unit } from '@/lib/api'
import { FloorRangeSpecs } from '@/components/FloorRangeSpecs'
import { FloorStockRow } from '@/components/FloorStockRow'
import { floorStockBadgeLabel, floorStockTone, floorStockUnitCountLabel } from '@/components/floor-stock'
import { UnitCardSpecs } from '@/components/UnitCardSpecs'
import {
  formatListedPrice,
  formatPriceCompetence,
} from '@/lib/unit-listing'
import {
  buildStatusSnapshot,
  detectPreHoldTransitionToast,
  PRE_RESERVE_POLL_MS,
} from '@/lib/reservation-polling'
import { cn } from '@/lib/utils'
import { Building2Icon, DoorOpenIcon, StoreIcon, WarehouseIcon, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

type BrokerUnitsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  building: BuildingWithUnits | null
  onReserved: () => void
}

function isGarageUnit(unit: Unit): boolean {
  return unit.is_garage === true
}

function isLot(unit: Unit): boolean {
  return unit.block_id != null || unit.block != null
}

function lotCaption(unit: Unit, form: BuildingFormKind | undefined): string | null {
  if (!isLot(unit)) {
    return null
  }

  const frontage = Number(unit.plot?.frontage_m)
  const parking = unit.house?.parking_spaces
  const parts = [
    commercialFormLabel(form),
    Number.isFinite(frontage) && frontage > 0
      ? `frente ${frontage.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m`
      : null,
    parking != null && parking > 0 ? `${parking} ${parking === 1 ? 'vaga' : 'vagas'}` : null,
    unit.plot?.corner ? 'esquina' : null,
  ].filter((part): part is string => Boolean(part))

  return parts.length > 0 ? parts.join(' · ') : null
}

function garageOwnerCodes(units: Unit[]): Map<string, string> {
  const owners = new Map<string, string>()

  for (const unit of units) {
    for (const spot of unit.assigned_garage_units ?? []) {
      owners.set(String(spot.id), unit.code)
    }
  }

  return owners
}

function garageLinkLabel(unit: Unit, owners: Map<string, string>): string | null {
  if (!isGarageUnit(unit)) {
    return null
  }

  const owner = owners.get(String(unit.id))

  if (owner === undefined) {
    return null
  }

  return owner ? `Vinculada à ${owner}` : 'Vinculada'
}

function predefinedGarageLabel(unit: Unit): string | null {
  if (isGarageUnit(unit)) {
    return null
  }

  const codes = (unit.assigned_garage_units ?? [])
    .map((spot) => spot.code)
    .filter((code) => code.length > 0)

  if (codes.length === 0) {
    return null
  }

  return codes.length === 1 ? `Vaga ${codes[0]}` : `Vagas ${codes.join(', ')}`
}

function draftGarageIds(unit: Unit, selectedIds: Unit['id'][]): Unit['id'][] {
  const assigned = (unit.assigned_garage_units ?? []).map((spot) => spot.id)
  const extras = selectedIds.filter(
    (id) => !assigned.some((assignedId) => sameUnitId(assignedId, id)),
  )

  return [...assigned, ...extras]
}

type PickerGarage = {
  id: Unit['id']
  code: string
  price: string | null
  privateArea: string | null
  locked: boolean
}

type PickerFloor = {
  key: string
  floor: number | null
  kind: FloorKind | null
  selectable: boolean
  spots: PickerGarage[]
}

function sameUnitId(left: Unit['id'], right: Unit['id']): boolean {
  return String(left) === String(right)
}

function isHallOrBasementGarage(unit: Unit): boolean {
  if (!isGarageUnit(unit)) {
    return false
  }

  if (unit.floor_kind === 'hall' || unit.floor_kind === 'garage') {
    return true
  }

  return unit.floor != null && unit.floor <= 0
}

function pickerGarageFloors(primary: Unit, units: Unit[]): PickerFloor[] {
  const owners = garageOwnerCodes(units)
  const restrictedFloor = primary.garage_floor_id ?? null
  const stockFloors = primary.garage_stock_floor_ids ?? []
  const unrestricted = restrictedFloor == null && stockFloors.length === 0
  const allowedFloors = new Set(restrictedFloor ? [restrictedFloor] : stockFloors)
  const lockedIds = new Set((primary.assigned_garage_units ?? []).map((spot) => String(spot.id)))
  const groups = new Map<string, PickerFloor>()

  function groupFor(unit: Unit): PickerFloor {
    const key = unit.floor_id != null ? String(unit.floor_id) : `floor:${unit.floor ?? 'sem-andar'}`
    const existing = groups.get(key)

    if (existing) {
      return existing
    }

    const created: PickerFloor = {
      key,
      floor: unit.floor ?? null,
      kind: unit.floor_kind ?? (unit.floor != null && unit.floor < 0 ? 'garage' : unit.floor === 0 ? 'hall' : null),
      selectable: unrestricted || (unit.floor_id != null && allowedFloors.has(unit.floor_id)),
      spots: [],
    }
    groups.set(key, created)

    return created
  }

  for (const unit of units) {
    if (!isHallOrBasementGarage(unit)) {
      continue
    }

    const floor = groupFor(unit)
    const locked = lockedIds.has(String(unit.id))

    if (!locked && (owners.has(String(unit.id)) || unit.status !== 'available')) {
      continue
    }

    floor.spots.push({
      id: unit.id,
      code: unit.code,
      price: unit.price,
      privateArea: unit.private_area_m2 ?? null,
      locked,
    })
  }

  const byCode = (left: PickerGarage, right: PickerGarage) =>
    left.code.localeCompare(right.code, 'pt-BR', { numeric: true })

  return [...groups.values()]
    .map((floor) => ({ ...floor, spots: floor.spots.toSorted(byCode) }))
    .toSorted((left, right) => (right.floor ?? -999) - (left.floor ?? -999))
}

function UnitRowActions({
  unit,
  garageLinkLabel: linkedLabel,
  holdingUnitId,
  onPreReserve,
  onContinueReservation,
  onCancelReservation,
  onOpenMessages,
  cancelling,
}: {
  unit: Unit
  garageLinkLabel: string | null
  holdingUnitId: string | null
  onPreReserve: (unit: Unit) => void
  onContinueReservation: (unit: Unit) => void
  onCancelReservation: (unit: Unit) => void
  onOpenMessages: (unit: Unit) => void
  cancelling: boolean
}) {
  if (linkedLabel) {
    return <p className="text-sm text-muted-foreground">{linkedLabel}</p>
  }

  const clientName = unit.reservation?.client?.name

  if (clientName) {
    return (
      <div className="flex w-full flex-col gap-2">
        <p className="text-sm">Reservado para {clientName}</p>
        <Button size="sm" variant="secondary" className="w-full" onClick={() => onOpenMessages(unit)}>
          Ver conversa
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="w-full"
          disabled={cancelling}
          onClick={() => onCancelReservation(unit)}
        >
          {cancelling ? 'Removendo...' : 'Remover reserva'}
        </Button>
      </div>
    )
  }

  if (unit.status === 'pre_reserved' && (unit.pre_hold?.held_by_me || unit.reservation)) {
    return (
      <Button
        size="sm"
        className="w-full"
        disabled={holdingUnitId === unit.id}
        onClick={() => onContinueReservation(unit)}
      >
        {holdingUnitId === unit.id ? 'Reservando...' : 'Continuar reserva'}
      </Button>
    )
  }

  if (unit.status === 'available' && !unitIsBlocked(unit)) {
    return (
      <Button
        size="sm"
        className="w-full"
        disabled={holdingUnitId === unit.id}
        onClick={() => onPreReserve(unit)}
      >
        {holdingUnitId === unit.id ? 'Reservando...' : 'Reservar'}
      </Button>
    )
  }

  return null
}

const UNIT_CARD_TONE = {
  open: 'bg-card ring-1 ring-foreground/10',
  sold: 'border border-dashed border-slate-400 bg-slate-50 text-slate-700 dark:bg-slate-950/40 dark:text-slate-200',
  reserved: 'border border-dashed border-orange-500 bg-orange-50 text-orange-950 dark:bg-orange-950/40 dark:text-orange-100',
  pre_reserved: 'border border-dashed border-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
  unavailable: 'border border-dashed border-red-400 bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-100',
  blocked: 'bg-muted text-muted-foreground ring-1 ring-foreground/10',
} as const

function unitIsBlocked(unit: Unit): boolean {
  return unit.not_sellable === true || unit.floor_not_sellable === true
}

function floorIsNotSellable(units: Unit[]): boolean {
  return units.length > 0 && units.every((unit) => unit.floor_not_sellable === true)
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
  if (unitIsBlocked(unit)) {
    return 'blocked'
  }

  if (unit.status === 'sold' || unit.status === 'reserved' || unit.status === 'pre_reserved' || unit.status === 'unavailable') {
    return unit.status
  }

  return 'open'
}

function unitStatusStamp(unit: Unit): string | null {
  if (unitIsBlocked(unit)) {
    return 'Não vendável'
  }

  if (unit.status === 'sold') {
    return 'Vendido'
  }

  if (unit.status === 'unavailable') {
    return 'Indisponível'
  }

  if (unit.reservation?.client?.name) {
    return null
  }

  if (unit.status === 'reserved' || unit.status === 'pre_reserved') {
    return 'Reservado'
  }

  return null
}

function FloorMapRow({
  row,
  title,
  form,
  expanded,
  priceMode,
  holdingUnitId,
  cancellingUnitId,
  garageOwners,
  onToggle,
  onPreReserve,
  onContinueReservation,
  onCancelReservation,
  onOpenMessages,
}: {
  row: BrokerFloorRow
  title: string
  form?: BuildingFormKind
  expanded: boolean
  priceMode?: 'incc' | 'fixed'
  holdingUnitId: string | null
  cancellingUnitId: string | null
  garageOwners: Map<string, string>
  onToggle: () => void
  onPreReserve: (unit: Unit) => void
  onContinueReservation: (unit: Unit) => void
  onCancelReservation: (unit: Unit) => void
  onOpenMessages: (unit: Unit) => void
}) {
  const Icon = floorIcon(row.kind, row.floor)
  const unitsId = `broker-floor-${row.key}`
  const tone = floorStockTone(row.kind, row.floor)
  const garage = row.kind === 'garage' || (row.floor != null && row.floor < 0)
  const notSellable = floorIsNotSellable(row.units)
  const sellable = row.units.filter((unit) => !unitIsBlocked(unit)).length
  const badgeLabel = row.blockName
    ? row.blockName
    : floorStockBadgeLabel(row.floor, row.kind)

  return (
    <FloorStockRow
      tone={tone}
      notSellable={notSellable}
      expanded={expanded}
      unitsId={unitsId}
      ariaLabel={title}
      icon={Icon}
      badgeLabel={badgeLabel}
      showGarageBadge={garage}
      unitCountLabel={floorStockUnitCountLabel(row.units.length, sellable, garage)}
      summary={<FloorRangeSpecs units={row.units} />}
      onToggle={onToggle}
    >
      {row.units.map((unit) => (
        <UnitFloorCard
          key={unit.id}
          unit={unit}
          form={form}
          priceMode={priceMode}
          holdingUnitId={holdingUnitId}
          cancelling={cancellingUnitId === unit.id}
          garageLinkLabel={garageLinkLabel(unit, garageOwners)}
          onPreReserve={onPreReserve}
          onContinueReservation={onContinueReservation}
          onCancelReservation={onCancelReservation}
          onOpenMessages={onOpenMessages}
        />
      ))}
    </FloorStockRow>
  )
}

function GarageSpotCard({
  code,
  price,
  privateArea,
  checked,
  locked,
  selectable,
  onToggle,
}: {
  code: string
  price: string | null
  privateArea: string | null
  checked: boolean
  locked: boolean
  selectable: boolean
  onToggle: () => void
}) {
  const blocked = locked || !selectable

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={
        locked
          ? `Vaga ${code} incluída`
          : selectable
            ? `Selecionar vaga ${code}`
            : `Vaga ${code} indisponível para esta unidade`
      }
      disabled={blocked}
      data-checked={checked ? 'true' : 'false'}
      className={cn(
        'flex w-fit min-w-36 flex-col items-start gap-1 rounded-xl px-3 py-3 text-left disabled:cursor-not-allowed',
        blocked && !locked ? UNIT_CARD_TONE.blocked : UNIT_CARD_TONE.open,
        checked && 'ring-2 ring-primary ring-inset',
      )}
      onClick={() => {
        if (!blocked) {
          onToggle()
        }
      }}
    >
      <span className="text-sm font-bold tabular-nums">{code}</span>
      {locked ? <span className="text-xs font-semibold tracking-wide uppercase">Incluída</span> : null}
      {!selectable && !locked ? (
        <span className="text-xs font-semibold tracking-wide uppercase">Indisponível</span>
      ) : null}
      <span className="text-sm font-bold tabular-nums whitespace-nowrap">{formatListedPrice(price)}</span>
      <UnitCardSpecs className="text-xs" areaM2={privateArea} />
    </button>
  )
}

function UnitFloorCard({
  unit,
  form,
  priceMode,
  holdingUnitId,
  cancelling,
  garageLinkLabel,
  onPreReserve,
  onContinueReservation,
  onCancelReservation,
  onOpenMessages,
}: {
  unit: Unit
  form?: BuildingFormKind
  priceMode?: 'incc' | 'fixed'
  holdingUnitId: string | null
  cancelling: boolean
  garageLinkLabel: string | null
  onPreReserve: (unit: Unit) => void
  onContinueReservation: (unit: Unit) => void
  onCancelReservation: (unit: Unit) => void
  onOpenMessages: (unit: Unit) => void
}) {
  const tone = unitCardTone(unit)
  const stamp = unitStatusStamp(unit)
  const hasOwnActions = Boolean(unit.reservation?.client?.name) || Boolean(unit.pre_hold?.held_by_me)
  const locked = tone !== 'open' && !hasOwnActions
  const caption = lotCaption(unit, form)
  const competence = formatPriceCompetence(unit.price_competence)
  const bedrooms = unit.bedrooms ?? unit.house?.bedrooms ?? null
  const bathrooms = unit.bathrooms ?? unit.house?.bathrooms ?? null
  const garageLabel = predefinedGarageLabel(unit)

  return (
    <div
      data-unit-status={unit.status}
      aria-disabled={locked || undefined}
      className={cn('flex w-fit min-w-36 flex-col items-start gap-1 rounded-xl px-3 py-3 text-left', UNIT_CARD_TONE[tone])}
    >
      <span className="text-sm font-bold tabular-nums">{unit.code}</span>
      {caption ? <span className="text-xs text-muted-foreground">{caption}</span> : null}
      {stamp ? <span className="text-xs font-semibold tracking-wide uppercase">{stamp}</span> : null}
      <span className="text-sm font-bold tabular-nums whitespace-nowrap">{formatListedPrice(unit.price)}</span>
      <UnitCardSpecs
        className="text-xs"
        areaM2={unit.private_area_m2 || unit.area_m2}
        bedrooms={bedrooms}
        bathrooms={bathrooms}
      />
      {garageLabel ? <span className="text-xs text-muted-foreground">{garageLabel}</span> : null}
      {unit.price && competence && priceMode !== 'fixed' ? (
        <span className="text-xs text-muted-foreground whitespace-nowrap">INCC-M · {competence}</span>
      ) : null}
      {priceMode === 'fixed' && unit.price ? (
        <span className="text-xs text-muted-foreground">Valor fixo</span>
      ) : null}
      <div className="mt-1 w-full">
        <UnitRowActions
          unit={unit}
          holdingUnitId={holdingUnitId}
          garageLinkLabel={garageLinkLabel}
          onPreReserve={onPreReserve}
          onContinueReservation={onContinueReservation}
          onCancelReservation={onCancelReservation}
          onOpenMessages={onOpenMessages}
          cancelling={cancelling}
        />
      </div>
    </div>
  )
}

export function BrokerUnitsDialog({
  open,
  onOpenChange,
  building,
  onReserved,
}: BrokerUnitsDialogProps) {
  const [units, setUnits] = useState<Unit[]>(building?.units ?? [])
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null)
  const [preHoldReservationId, setPreHoldReservationId] = useState<number | null>(null)
  const [preHoldExpiresAt, setPreHoldExpiresAt] = useState<string | null>(null)
  const [preHoldFormOpen, setPreHoldFormOpen] = useState(false)
  const [proposalOpen, setProposalOpen] = useState(false)
  const [proposalGarageUnits, setProposalGarageUnits] = useState<GarageUnit[]>([])
  const [messagesReservationId, setMessagesReservationId] = useState<number | null>(null)
  const [messagesOpen, setMessagesOpen] = useState(false)
  const [cancellingUnitId, setCancellingUnitId] = useState<string | null>(null)
  const [cancelUnit, setCancelUnit] = useState<Unit | null>(null)
  const [holdingUnitId, setHoldingUnitId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [garagePickerUnit, setGaragePickerUnit] = useState<Unit | null>(null)
  const [selectedGarageIds, setSelectedGarageIds] = useState<Unit['id'][]>([])
  const [openGarageFloorKey, setOpenGarageFloorKey] = useState<string | null>(null)
  const [openFloorKey, setOpenFloorKey] = useState<string | null>(null)
  const [section, setSection] = useState('informacao')
  const [unitsLoading, setUnitsLoading] = useState(false)

  const previousStatusRef = useRef(buildStatusSnapshot(building?.units ?? []))
  const toastShownForRef = useRef(new Set<string>())
  const pollingPausedRef = useRef(false)

  const garageOwners = useMemo(() => garageOwnerCodes(units), [units])
  const pickerFloors = useMemo(
    () => (garagePickerUnit ? pickerGarageFloors(garagePickerUnit, units) : []),
    [garagePickerUnit, units],
  )

  const floorRows = useMemo(() => groupUnitsByFloor(units), [units])
  const showTowerName = useMemo(() => {
    const names = new Set(floorRows.flatMap((row) => (row.towerName ? [row.towerName] : [])))
    return names.size > 1
  }, [floorRows])
  const unitsSource = open && building ? building : null
  const [previousUnitsSource, setPreviousUnitsSource] = useState(unitsSource)
  const floorResetKey = `${building?.id ?? ''}:${open}`
  const [previousFloorResetKey, setPreviousFloorResetKey] = useState(floorResetKey)

  if (previousUnitsSource !== unitsSource) {
    setPreviousUnitsSource(unitsSource)

    if (open && building) {
      setUnits(building.units)
      previousStatusRef.current = buildStatusSnapshot(building.units)
      toastShownForRef.current.clear()
    }
  }

  if (previousFloorResetKey !== floorResetKey) {
    setPreviousFloorResetKey(floorResetKey)
    setOpenFloorKey(null)
  }

  useEffect(() => {
    if (!open || !building || preHoldFormOpen || proposalOpen || cancelUnit !== null || garagePickerUnit !== null) {
      return
    }

    const currentBuilding = building
    let cancelled = false

    async function pollUnits() {
      if (pollingPausedRef.current || cancelled) {
        return
      }

      try {
        const allUnits = await brokerApi.listUnits()
        const nextUnits = allUnits.filter((unit) => unit.building?.id === currentBuilding.id)

        const toastTarget = detectPreHoldTransitionToast(
          previousStatusRef.current,
          nextUnits,
          toastShownForRef.current,
        )

        if (toastTarget) {
          toastShownForRef.current.add(toastTarget.unitId)
          toast.message(
            `Unidade ${toastTarget.unitCode} acaba de ser reservada por outro corretor.`,
          )
        }

        previousStatusRef.current = buildStatusSnapshot(nextUnits)
        setUnits(nextUnits)
      } catch {
        // Polling silencioso — não interrompe o fluxo do corretor.
      }
    }

    void pollUnits()
    const intervalId = window.setInterval(() => void pollUnits(), PRE_RESERVE_POLL_MS)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [building, open, preHoldFormOpen, proposalOpen, cancelUnit, garagePickerUnit])

  useEffect(() => {
    if (!open || section !== 'unidades' || !building) {
      return
    }

    const currentBuilding = building
    let cancelled = false

    void Promise.resolve()
      .then(() => brokerApi.listUnits())
      .then((allUnits) => {
        if (cancelled || !Array.isArray(allUnits)) {
          return
        }

        setUnits(allUnits.filter((unit) => unit.building?.id === currentBuilding.id))
      })
      .catch(() => {
        // Mantém as unidades já recebidas com o edifício.
      })
      .finally(() => {
        if (!cancelled) {
          setUnitsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [building, open, section])

  function selectSection(value: string) {
    if (value === section) {
      return
    }

    if (value === 'unidades') {
      setUnitsLoading(true)
    }

    setSection(value)
  }

  function openPreHoldForm(unit: Unit, reservationId: number, expiresAt: string | null) {
    setSelectedUnit(unit)
    setPreHoldReservationId(reservationId)
    setPreHoldExpiresAt(expiresAt)
    setPreHoldFormOpen(true)
  }

  function openProposalForm(
    unit: Unit,
    reservationId: number,
    expiresAt: string | null,
    garageUnits: GarageUnit[] = [],
  ) {
    setSelectedUnit(unit)
    setProposalGarageUnits(garageUnits)
    setPreHoldReservationId(reservationId)
    setPreHoldExpiresAt(expiresAt)
    setProposalOpen(true)
  }

  function handlePreReserveClick(unit: Unit) {
    setError(null)

    if (isLot(unit) || unit.no_garage || isGarageUnit(unit)) {
      void submitDraft(unit, [])
      return
    }

    const floors = pickerGarageFloors(unit, units)
    setGaragePickerUnit(unit)
    setSelectedGarageIds([])
    setOpenGarageFloorKey(floors.find((floor) => floor.selectable)?.key ?? null)
  }

  async function submitDraft(unit: Unit, garageUnitIds: Unit['id'][]) {
    setHoldingUnitId(unit.id)
    setGaragePickerUnit(null)

    try {
      const reservation = await brokerApi.createDraft(unit.id, garageUnitIds)
      openProposalForm(
        unit,
        reservation.id,
        reservation.draft_expires_at ?? reservation.expires_at,
        reservation.garage_units ?? [],
      )
    } catch (err) {
      const message =
        err instanceof ApiRequestError && err.status === 422
          ? err.message
          : 'Não foi possível reservar a unidade.'

      toast.error(message)
      setError(message)
    } finally {
      setHoldingUnitId(null)
    }
  }

  function handleContinueReservation(unit: Unit) {
    const reservationId = unit.reservation?.id ?? unit.pre_hold?.reservation_id
    const expiresAt = unit.reservation?.expires_at ?? unit.pre_hold?.expires_at ?? null
    const reservationStatus = unit.reservation?.status

    if (!reservationId) {
      return
    }

    if (
      reservationStatus === 'proposal_draft' ||
      reservationStatus === 'proposal_pending' ||
      reservationStatus === 'proposal_returned'
    ) {
      openProposalForm(unit, reservationId, expiresAt, unit.reservation?.garage_units ?? [])
      return
    }

    openPreHoldForm(unit, reservationId, expiresAt)
  }

  function handleOpenMessages(unit: Unit) {
    const reservationId = unit.reservation?.id
    if (!reservationId) {
      return
    }

    setMessagesReservationId(reservationId)
    setMessagesOpen(true)
  }

  async function handleConfirmCancel(reason: string) {
    const unit = cancelUnit
    const reservationId = unit?.reservation?.id
    if (!unit || !reservationId) {
      return
    }

    try {
      setError(null)
      setCancellingUnitId(unit.id)
      await brokerApi.cancelReservation(reservationId, reason)
      onReserved()
    } catch {
      throw new Error('cancel_failed')
    } finally {
      setCancellingUnitId(null)
    }
  }

  function toggleGarage(id: Unit['id']) {
    setSelectedGarageIds((current) =>
      current.some((value) => sameUnitId(value, id))
        ? current.filter((value) => !sameUnitId(value, id))
        : [...current, id],
    )
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelectedUnit(null)
            setPreHoldReservationId(null)
            setPreHoldExpiresAt(null)
            setPreHoldFormOpen(false)
            setProposalOpen(false)
            setCancelUnit(null)
            setGaragePickerUnit(null)
            setOpenGarageFloorKey(null)
            setSection('informacao')
            setUnitsLoading(false)
            setError(null)
          }
          onOpenChange(nextOpen)
        }}
      >
        <DialogContent className="max-w-4xl sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{building?.name ?? 'Unidades'}</DialogTitle>
            <DialogDescription>
              Informações, unidades e localização do empreendimento.
            </DialogDescription>
          </DialogHeader>

          <DialogBody>
          <Tabs
            value={section}
            onValueChange={(value) => {
              if (typeof value === 'string') {
                selectSection(value)
              }
            }}
          >
            <TabsList className="w-full">
              <TabsTrigger value="informacao">Informações</TabsTrigger>
              <TabsTrigger value="unidades">Unidades</TabsTrigger>
              <TabsTrigger value="localizacao">Localização</TabsTrigger>
            </TabsList>
            <TabsContent value="informacao" className="pt-4">
              {section === 'informacao' && building ? <BrokerBuildingInfoPanel building={building} /> : null}
            </TabsContent>
            <TabsContent value="unidades" className="flex flex-col gap-3 pt-4">
              {unitsLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
                  <Spinner aria-hidden={false} aria-label="Carregando unidades" />
                  Carregando unidades
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    {building?.form === 'house'
                      ? 'A unidade aparece abaixo. Vendidas e reservadas não podem ser escolhidas.'
                      : 'Abra um pavimento para ver as unidades. Vendidas e reservadas não podem ser escolhidas. Vagas vinculadas entram na reserva da unidade. Vagas livres podem ser reservadas.'}
                  </p>
                  {error ? <p className="text-sm text-destructive">{error}</p> : null}
                  {floorRows.length === 0 ? (
                    <p className="rounded-lg border px-4 py-6 text-center text-sm text-muted-foreground">
                      Nenhuma unidade liberada neste empreendimento.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {floorRows.map((row) => (
                        <FloorMapRow
                          key={row.key}
                          row={row}
                          title={rowTitle(row, showTowerName)}
                          form={building?.form}
                          expanded={openFloorKey === row.key}
                          priceMode={building?.price_mode}
                          holdingUnitId={holdingUnitId}
                          cancellingUnitId={cancellingUnitId}
                          garageOwners={garageOwners}
                          onToggle={() => setOpenFloorKey((current) => (current === row.key ? null : row.key))}
                          onPreReserve={handlePreReserveClick}
                          onContinueReservation={handleContinueReservation}
                          onCancelReservation={setCancelUnit}
                          onOpenMessages={handleOpenMessages}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </TabsContent>
            <TabsContent value="localizacao" className="pt-4">
              {section === 'localizacao' && building ? <BrokerBuildingMap building={building} /> : null}
            </TabsContent>
          </Tabs>
          </DialogBody>
        </DialogContent>
      </Dialog>

      <Dialog
        open={garagePickerUnit !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setGaragePickerUnit(null)
            setSelectedGarageIds([])
            setOpenGarageFloorKey(null)
          }
        }}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Vagas de garagem</DialogTitle>
            <DialogDescription>
              Escolha sem vaga ou uma vaga do pavimento liberado para a unidade{' '}
              {garagePickerUnit?.code ?? ''}. Os demais pavimentos aparecem só para consulta.
              {pickerFloors.some((floor) => floor.spots.some((spot) => spot.locked))
                ? ' A vaga já definida entra na reserva.'
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-3 py-1">
              <button
                type="button"
                role="radio"
                aria-checked={selectedGarageIds.length === 0}
                aria-label="Sem vaga de garagem"
                data-checked={selectedGarageIds.length === 0 ? 'true' : 'false'}
                className={cn(
                  'flex w-fit min-w-36 flex-col items-start gap-1 rounded-xl px-3 py-3 text-left',
                  UNIT_CARD_TONE.open,
                  selectedGarageIds.length === 0 && 'ring-2 ring-primary ring-inset',
                )}
                onClick={() => setSelectedGarageIds([])}
              >
                <span className="text-sm font-bold">Sem vaga</span>
                <span className="text-xs text-muted-foreground">Não incluir garagem</span>
              </button>
              {pickerFloors.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma vaga liberada para esta unidade.</p>
              ) : (
                pickerFloors.map((floor) => {
                  const label = floorStockBadgeLabel(floor.floor, floor.kind)
                  const expanded = openGarageFloorKey === floor.key

                  return (
                    <FloorStockRow
                      key={floor.key}
                      tone={floorStockTone(floor.kind, floor.floor)}
                      expanded={expanded}
                      unitsId={`garage-floor-${floor.key}`}
                      ariaLabel={`Vagas do ${label}`}
                      icon={floor.floor != null && floor.floor < 0 ? WarehouseIcon : DoorOpenIcon}
                      badgeLabel={label}
                      showGarageBadge
                      unitCountLabel={floor.spots.length === 1 ? '1 vaga' : `${floor.spots.length} vagas`}
                      summary={floor.selectable ? null : <span className="text-xs text-muted-foreground">Não selecionável</span>}
                      onToggle={() => setOpenGarageFloorKey((current) => (current === floor.key ? null : floor.key))}
                    >
                      {floor.spots.length === 0 ? (
                        <p className="w-full text-sm text-muted-foreground">Nenhuma vaga livre neste pavimento.</p>
                      ) : (
                        floor.spots.map((garage) => (
                          <GarageSpotCard
                            key={String(garage.id)}
                            code={garage.code}
                            price={garage.price}
                            privateArea={garage.privateArea}
                            checked={garage.locked || selectedGarageIds.some((id) => sameUnitId(id, garage.id))}
                            locked={garage.locked}
                            selectable={floor.selectable}
                            onToggle={() => toggleGarage(garage.id)}
                          />
                        ))
                      )}
                    </FloorStockRow>
                  )
                })
              )}
            </div>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setGaragePickerUnit(null)
                setSelectedGarageIds([])
              }}
            >
              Cancelar
            </Button>
            <Button
              disabled={garagePickerUnit === null || holdingUnitId !== null}
              onClick={() => {
                if (garagePickerUnit) {
                  void submitDraft(garagePickerUnit, draftGarageIds(garagePickerUnit, selectedGarageIds))
                }
              }}
            >
              {holdingUnitId !== null ? 'Reservando...' : 'Continuar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BrokerPreHoldDialog
        open={preHoldFormOpen}
        onOpenChange={(nextOpen) => {
          pollingPausedRef.current = nextOpen
          setPreHoldFormOpen(nextOpen)
          if (!nextOpen) {
            setPreHoldReservationId(null)
            setPreHoldExpiresAt(null)
          }
        }}
        unit={selectedUnit}
        reservationId={preHoldReservationId}
        expiresAt={preHoldExpiresAt}
        onReserved={() => {
          setPreHoldFormOpen(false)
          onOpenChange(false)
          onReserved()
        }}
      />

      <BrokerReservationDialog
        open={proposalOpen}
        onOpenChange={(nextOpen) => {
          pollingPausedRef.current = nextOpen
          setProposalOpen(nextOpen)
          if (!nextOpen) {
            setPreHoldReservationId(null)
            setPreHoldExpiresAt(null)
            setProposalGarageUnits([])
          }
        }}
        unit={selectedUnit}
        garageUnits={proposalGarageUnits}
        reservationId={preHoldReservationId}
        expiresAt={preHoldExpiresAt}
        releaseHoldOnClose={false}
        client={selectedUnit?.reservation?.client ?? null}
        onReserved={() => {
          setProposalOpen(false)
          onOpenChange(false)
          onReserved()
        }}
      />

      <ReservationCancelDialog
        open={cancelUnit !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setCancelUnit(null)
          }
        }}
        clientName={cancelUnit?.reservation?.client?.name}
        onConfirm={handleConfirmCancel}
      />

      <ReservationMessagesDialog
        profile="broker"
        reservationId={messagesReservationId}
        open={messagesOpen}
        onOpenChange={setMessagesOpen}
      />
    </>
  )
}
