import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowDownToLineIcon,
  BadgeCheckIcon,
  Building2Icon,
  CircleOffIcon,
  FilePenLineIcon,
  HomeIcon,
  LandPlotIcon,
  LayersIcon,
  MapPinIcon,
  PlusIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { BuildingFloorsDialog } from '@/apps/builder/components/BuildingFloorsDialog'
import {
  buildingCategoryLabels,
  buildingEditorPath,
  buildingFormLabels,
  countPhrase,
  newBuildingPath,
  floorsConfigured,
  formatBuildingAddress,
  formatPriceRange,
  listingStatus,
  priceModeLabel,
  rangePhrase,
  type ListingStatus,
} from '@/apps/builder/lib/building-card'
import { unitStatusLegend, type UnitStatus } from '@/apps/builder/lib/unit-status'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BuildingCoverImage } from '@/components/buildings/BuildingCoverImage'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { useBuilderPermissions } from '@/apps/builder/hooks/use-builder-permissions'
import { builderApi, type Building, type BuildingFormKind, type UnitsSummary } from '@/lib/api'
const statusPlurals: Record<UnitStatus, [string, string]> = {
  available: ['disponível', 'disponíveis'],
  pre_reserved: ['pré-reserva', 'pré-reserva'],
  reserved: ['reservada', 'reservadas'],
  sold: ['vendida', 'vendidas'],
  unavailable: ['indisponível', 'indisponíveis'],
}

function buildingHref(building: Building): string {
  if (!building.published && !building.wizard_completed_at) {
    if (building.form === undefined || building.form === 'vertical') {
      return `/buildings/${building.id}/wizard`
    }

    return buildingEditorPath(building)
  }

  return `/buildings/${building.id}`
}

function statusPhrase(count: number, status: UnitStatus): string {
  const [singular, plural] = statusPlurals[status]
  return `${count} ${count === 1 ? singular : plural}`
}

const SEARCH_MIN_LENGTH = 3
const SEARCH_DEBOUNCE_MS = 300

function foldSearch(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR')
}

function matchesQuery(value: string, query: string): boolean {
  const needle = foldSearch(query)
  if (needle.length < SEARCH_MIN_LENGTH) return true
  return foldSearch(value).includes(needle)
}

function useDeferredQuery(): [string, (value: string) => void] {
  const [applied, setApplied] = useState('')
  const timer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  function schedule(value: string) {
    if (timer.current !== null) window.clearTimeout(timer.current)

    const trimmed = value.trim()
    if (trimmed.length < SEARCH_MIN_LENGTH) {
      setApplied('')
      return
    }

    timer.current = window.setTimeout(() => {
      timer.current = null
      setApplied(trimmed)
    }, SEARCH_DEBOUNCE_MS)
  }

  return [applied, schedule]
}

function Cover({
  building,
  className,
}: {
  building: Building
  className?: string
}) {
  return (
    <BuildingCoverImage
      buildingId={building.id}
      coverImage={building.cover_image}
      alt=""
      fetchBlob={builderApi.fetchBuildingMediaBlob}
      className={className}
    />
  )
}

const listingMarks: Record<ListingStatus, { label: string; dot: string }> = {
  published: { label: 'Publicado', dot: 'bg-emerald-500' },
  draft: { label: 'Rascunho', dot: 'bg-amber-400' },
  inactive: { label: 'Inativo', dot: 'bg-zinc-400' },
}

function statusValue(value: string | null): ListingStatus | null {
  if (value === 'published' || value === 'draft' || value === 'inactive') return value

  return null
}

function emptyListingMessage(status: ListingStatus): string {
  if (status === 'draft') return 'Nenhum rascunho.'
  if (status === 'inactive') return 'Nenhum empreendimento inativo.'

  return 'Nenhum empreendimento publicado.'
}

function ListingMark({ status }: { status: ListingStatus }) {
  const mark = listingMarks[status]

  return (
    <Badge
      variant="secondary"
      className="absolute top-2 right-2 z-10 border-transparent bg-background/90 text-foreground shadow-sm"
    >
      <span className={`size-2 rounded-full ${mark.dot}`} aria-hidden />
      {mark.label}
    </Badge>
  )
}

function PainelStructure({ building }: { building: Building }) {
  const card = building.list_card
  const form = building.form ?? 'vertical'

  if (form === 'house') {
    const total = building.units_summary?.total ?? building.units_count ?? 0

    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <HomeIcon className="size-3.5 shrink-0" aria-hidden />
        {countPhrase(total, 'unidade', 'unidades')}
      </p>
    )
  }

  if (form !== 'vertical') {
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <LandPlotIcon className="size-3.5 shrink-0" aria-hidden />
        {countPhrase(card?.blocks_count ?? 0, 'quadra', 'quadras')}
      </p>
    )
  }

  return (
    <ul className="space-y-1 text-sm text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <Building2Icon className="size-3.5 shrink-0" aria-hidden />
        {countPhrase(card?.towers_count ?? 0, 'torre', 'torres')}
      </li>
      <li className="flex items-center gap-1.5">
        {floorsConfigured(card?.floors_above) ? (
          <>
            <LayersIcon className="size-3.5 shrink-0" aria-hidden />
            {rangePhrase(card?.floors_above, 'pavimento', 'pavimentos')}
          </>
        ) : (
          <>
            <TriangleAlertIcon className="size-3.5 shrink-0 text-amber-600" aria-hidden />
            <span className="text-amber-700">Pavimentos não configurados</span>
          </>
        )}
      </li>
      <li className="flex items-center gap-1.5">
        <ArrowDownToLineIcon className="size-3.5 shrink-0" aria-hidden />
        {rangePhrase(card?.basements, 'subsolo', 'subsolos')}
      </li>
    </ul>
  )
}

function AvailabilityMeter({ summary }: { summary?: UnitsSummary }) {
  const total = summary?.total ?? 0

  if (!summary || total === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma unidade cadastrada</p>
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">
        {summary.available} de {total} {summary.available === 1 ? 'disponível' : 'disponíveis'}
      </p>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        {unitStatusLegend.map(({ status, color }) =>
          summary[status] > 0 ? (
            <div
              key={status}
              className={color}
              style={{ width: `${(summary[status] / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {unitStatusLegend.map(({ status, color }) => (
          <span key={status} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={`size-1.5 rounded-full ${color}`} />
            {statusPhrase(summary[status], status)}
          </span>
        ))}
      </div>
    </div>
  )
}

function PainelRow({ building }: { building: Building }) {
  const card = building.list_card
  const form = building.form ?? 'vertical'
  const href = buildingHref(building)
  const address = formatBuildingAddress(building)
  const price = formatPriceRange(card?.price_min ?? null, card?.price_max ?? null)

  return (
    <article className="relative flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 lg:flex-row lg:items-stretch">
      <div className="relative h-36 w-full shrink-0 lg:h-auto lg:w-40">
        <Cover
          building={building}
          className="absolute inset-0 aspect-auto h-full w-full rounded-none [&>div]:px-2 [&>div]:text-xs"
        />
        <ListingMark status={listingStatus(building)} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-base font-semibold">
            <Link to={href} className="hover:underline">
              {building.name}
            </Link>
          </h2>
          {address ? (
            <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
              <MapPinIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {address}
            </p>
          ) : null}
          {building.delivery_label ? (
            <p className="text-sm text-muted-foreground">{building.delivery_label}</p>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">{buildingCategoryLabels[building.category ?? 'residential']}</Badge>
            <Badge variant="outline">{buildingFormLabels[form]}</Badge>
          </div>
        </div>

      <div className="shrink-0 lg:w-52">
        <PainelStructure building={building} />
      </div>

      <div className="space-y-1 lg:w-56 lg:shrink-0">
        <p className="text-xs text-muted-foreground">Faixa de valor</p>
        <p className="text-lg font-semibold tracking-tight tabular-nums">{price}</p>
        <p className="text-xs text-muted-foreground">{priceModeLabel(building.price_mode)}</p>
      </div>

      <div className="space-y-3 lg:w-72 lg:shrink-0">
        <AvailabilityMeter summary={building.units_summary} />
        <BuildingFloorsDialog building={building} label="Ver unidades" buttonClassName="mt-0" />
      </div>
      </div>
    </article>
  )
}

const addBuildingMenu: Array<{ form: BuildingFormKind; icon: typeof Building2Icon }> = [
  { form: 'vertical', icon: Building2Icon },
  { form: 'subdivision', icon: LandPlotIcon },
  { form: 'house', icon: HomeIcon },
  { form: 'townhouse', icon: LayersIcon },
  { form: 'semi_detached', icon: HomeIcon },
]

function AddBuildingMenu() {
  const navigate = useNavigate()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" />}>
        <PlusIcon />
        Adicionar
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {addBuildingMenu.map(({ form, icon: Icon }) => (
          <DropdownMenuItem key={form} onClick={() => navigate(newBuildingPath(form))}>
            <Icon />
            {buildingFormLabels[form]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function BuildingsPage() {
  const { can } = useBuilderPermissions()
  const [buildings, setBuildings] = useState<Building[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<ListingStatus>('published')
  const [appliedQuery, scheduleQuery] = useDeferredQuery()

  const [previousStatusFilter, setPreviousStatusFilter] = useState(statusFilter)

  if (previousStatusFilter !== statusFilter) {
    setPreviousStatusFilter(statusFilter)
    setBuildings([])
    setError(null)
    setLoading(true)
  }

  useEffect(() => {
    let cancelled = false

    void builderApi
      .listBuildings(statusFilter)
      .then((next) => {
        if (!cancelled) {
          setBuildings(next)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBuildings([])
          setError('Não foi possível carregar os empreendimentos.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [statusFilter])

  const visible = buildings.filter((building) =>
    matchesQuery(`${building.name} ${formatBuildingAddress(building)}`, appliedQuery),
  )

  return (
    <BuilderDashboardShell
      title="Empreendimentos"
      actions={
        <>
          <Label htmlFor="building-search" className="sr-only">
            Localizar
          </Label>
          <Input
            id="building-search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              scheduleQuery(event.target.value)
            }}
            placeholder="Localizar"
            className="w-40 sm:w-56"
          />
          <Tabs
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(statusValue(value) ?? 'published')}
          >
            <TabsList aria-label="Situação do empreendimento">
              <TabsTrigger value="published">
                <BadgeCheckIcon data-icon="inline-start" />
                Publicados
              </TabsTrigger>
              <TabsTrigger value="draft">
                <FilePenLineIcon data-icon="inline-start" />
                Rascunhos
              </TabsTrigger>
              <TabsTrigger value="inactive">
                <CircleOffIcon data-icon="inline-start" />
                Inativo
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {can('buildings.manage') ? <AddBuildingMenu /> : null}
        </>
      }
    >
      <div className="space-y-6">
        {error && <p className="text-sm text-destructive">{error}</p>}

        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          <div className="flex flex-col gap-3">
            {visible.map((building) => (
              <PainelRow key={building.id} building={building} />
            ))}
          </div>
        )}

        {!loading && visible.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {buildings.length === 0 ? emptyListingMessage(statusFilter) : 'Nenhum empreendimento encontrado.'}
          </p>
        )}
      </div>

    </BuilderDashboardShell>
  )
}
