import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownToLineIcon,
  Building2Icon,
  LandPlotIcon,
  LayersIcon,
  MapPinIcon,
  PlusIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from 'lucide-react'
import { BuildingFloorsDialog } from '@/apps/builder/components/BuildingFloorsDialog'
import {
  buildingCategoryLabels,
  buildingFormLabels,
  countPhrase,
  floorsConfigured,
  formatBuildingAddress,
  formatCountRange,
  formatPriceRange,
  priceModeLabel,
  rangePhrase,
} from '@/apps/builder/lib/building-card'
import { unitStatusLegend, type UnitStatus } from '@/apps/builder/lib/unit-status'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { BuildingCoverImage } from '@/components/buildings/BuildingCoverImage'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { useBuilderPermissions } from '@/apps/builder/hooks/use-builder-permissions'
import { builderApi, type Building, type UnitsSummary } from '@/lib/api'
import { cn } from '@/lib/utils'

type ListLayout = 'faixa' | 'painel'

const statusPlurals: Record<UnitStatus, [string, string]> = {
  available: ['disponível', 'disponíveis'],
  pre_reserved: ['pré-reserva', 'pré-reservas'],
  reserved: ['reservado', 'reservados'],
  sold: ['vendido', 'vendidos'],
  unavailable: ['indisponível', 'indisponíveis'],
}

function buildingHref(building: Building): string {
  if (!building.published && !building.wizard_completed_at) {
    if (building.form === 'subdivision') {
      return `/buildings/${building.id}/subdivision`
    }

    if (building.form === 'house_and_lot') {
      return `/buildings/${building.id}/houses`
    }

    return `/buildings/${building.id}/wizard`
  }

  return `/buildings/${building.id}`
}

function statusPhrase(count: number, status: UnitStatus): string {
  const [singular, plural] = statusPlurals[status]
  return `${count} ${count === 1 ? singular : plural}`
}

function StructureFact({
  icon: Icon,
  label,
  value,
  spread = false,
}: {
  icon: LucideIcon
  label: string
  value: string
  spread?: boolean
}) {
  return (
    <div className={`flex min-w-0 flex-col items-center gap-1 text-center ${spread ? 'flex-1' : ''}`}>
      <dt className="flex items-center gap-1 text-xs leading-tight text-muted-foreground">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </dt>
      <dd className="text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function StatusCounts({ summary, published }: { summary?: UnitsSummary; published: boolean }) {
  if (!summary || summary.total === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {published ? 'Nenhuma unidade cadastrada' : 'Continuar cadastro'}
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{summary.total} unidades no total</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
        {unitStatusLegend.map(({ status, label, color }) => (
          <span key={status} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={`size-2 rounded-full ${color}`} />
            {summary[status]} {label.toLowerCase()}
          </span>
        ))}
      </div>
    </div>
  )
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

function PublicationBadge({ published, className }: { published: boolean; className?: string }) {
  return (
    <Badge className={className} variant={published ? 'default' : 'secondary'}>
      {published ? 'Publicado' : 'Rascunho'}
    </Badge>
  )
}

function FaixaRow({ building }: { building: Building }) {
  const card = building.list_card
  const form = building.form ?? 'vertical'
  const href = buildingHref(building)
  const address = formatBuildingAddress(building)
  const price = formatPriceRange(card?.price_min ?? null, card?.price_max ?? null)

  return (
    <article className="flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 sm:flex-row">
      <div className="relative shrink-0 sm:w-56">
        <Cover building={building} className="aspect-[16/10] sm:aspect-auto sm:h-full sm:min-h-44" />
        <PublicationBadge published={building.published} className="absolute top-3 right-3" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 space-y-3">
          <h2 className="text-base font-semibold">
            <Link to={href} className="hover:underline">
              {building.name}
            </Link>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">{buildingFormLabels[form]}</Badge>
            <Badge variant="outline">{buildingCategoryLabels[building.category ?? 'residential']}</Badge>
            <Badge variant="outline">{building.price_mode === 'fixed' ? 'Valor fixo' : 'INCC'}</Badge>
          </div>
          {address ? <p className="text-sm text-muted-foreground">{address}</p> : null}
          <dl className="flex max-w-sm items-start gap-2">
            {form === 'vertical' ? (
              <>
                <StructureFact spread icon={Building2Icon} label="Torres" value={String(card?.towers_count ?? 0)} />
                <StructureFact
                  spread
                  icon={LayersIcon}
                  label="Pavimentos"
                  value={card?.floors_above ? formatCountRange(card.floors_above) : '—'}
                />
                <StructureFact
                  spread
                  icon={ArrowDownToLineIcon}
                  label="Subsolos"
                  value={card?.basements ? formatCountRange(card.basements) : '—'}
                />
              </>
            ) : (
              <StructureFact icon={LandPlotIcon} label="Quadras" value={String(card?.blocks_count ?? 0)} />
            )}
          </dl>
        </div>

        <div className="space-y-3 lg:w-72 lg:shrink-0">
          <p className="text-sm">
            <span className="text-muted-foreground">Faixa de valor </span>
            <span className="font-medium tabular-nums">{price}</span>
          </p>
          <StatusCounts summary={building.units_summary} published={building.published} />
        </div>

        <BuildingFloorsDialog building={building} buttonClassName="lg:self-center" />
      </div>
    </article>
  )
}

function PainelStructure({ building }: { building: Building }) {
  const card = building.list_card
  const form = building.form ?? 'vertical'

  if (form !== 'vertical') {
    return (
      <p className="flex items-center gap-1.5 text-sm text-zinc-300">
        <LandPlotIcon className="size-3.5 shrink-0" aria-hidden />
        {countPhrase(card?.blocks_count ?? 0, 'quadra', 'quadras')}
      </p>
    )
  }

  return (
    <ul className="space-y-1 text-sm text-zinc-300">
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
            <TriangleAlertIcon className="size-3.5 shrink-0 text-amber-400" aria-hidden />
            <span className="text-amber-300">Pavimentos não configurados</span>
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
    return <p className="text-sm text-zinc-400">Nenhuma unidade cadastrada</p>
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">
        {summary.available} de {total} {summary.available === 1 ? 'disponível' : 'disponíveis'}
      </p>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/10">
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
          <span key={status} className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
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
    <article className="flex flex-col gap-4 rounded-xl bg-zinc-950 p-3 text-zinc-100 lg:flex-row lg:items-center">
      <div className="flex min-w-0 flex-1 gap-3">
        <div className="size-20 shrink-0 overflow-hidden rounded-lg">
          <Cover building={building} className="aspect-square size-full [&>div]:px-1 [&>div]:text-[10px] [&>div]:leading-tight" />
        </div>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold">
              <Link to={href} className="hover:underline">
                {building.name}
              </Link>
            </h2>
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                building.published ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-zinc-300',
              )}
            >
              {building.published ? 'Publicado' : 'Rascunho'}
            </span>
          </div>
          {address ? (
            <p className="flex items-start gap-1.5 text-sm text-zinc-400">
              <MapPinIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {address}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-zinc-300">
              {buildingCategoryLabels[building.category ?? 'residential']}
            </span>
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-zinc-300">
              {buildingFormLabels[form]}
            </span>
          </div>
          <PainelStructure building={building} />
        </div>
      </div>

      <div className="space-y-1 lg:w-56 lg:shrink-0">
        <p className="text-xs text-zinc-400">Faixa de valor</p>
        <p className="text-lg font-semibold tracking-tight tabular-nums">{price}</p>
        <p className="text-xs text-zinc-400">{priceModeLabel(building.price_mode)}</p>
      </div>

      <div className="space-y-3 lg:w-72 lg:shrink-0">
        <AvailabilityMeter summary={building.units_summary} />
        <BuildingFloorsDialog
          building={building}
          label="Ver unidades"
          buttonClassName="mt-0 border-white/15 bg-transparent text-zinc-100 hover:bg-white/10 hover:text-white"
        />
      </div>
    </article>
  )
}

export function BuildingsPage() {
  const { can } = useBuilderPermissions()
  const [buildings, setBuildings] = useState<Building[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [layout, setLayout] = useState<ListLayout>('faixa')

  async function load() {
    try {
      setError(null)
      setBuildings(await builderApi.listBuildings())
    } catch {
      setError('Não foi possível carregar os empreendimentos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const Row = layout === 'faixa' ? FaixaRow : PainelRow

  return (
    <BuilderDashboardShell
      title="Empreendimentos"
      actions={
        can('buildings.manage') ? (
          <Link
            to="/buildings/new"
            aria-label="Novo empreendimento"
            className={buttonVariants({ variant: 'default', size: 'icon-sm' })}
          >
            <PlusIcon />
          </Link>
        ) : null
      }
    >
      <div className="space-y-6">
        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            {unitStatusLegend.map(({ status, label, color }) => (
              <span key={status} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className={`size-2.5 rounded-full ${color}`} />
                {label}
              </span>
            ))}
          </div>

          <div role="radiogroup" aria-label="Layout da lista" className="flex rounded-lg bg-muted p-0.5">
            {(
              [
                ['faixa', 'Faixa clara'],
                ['painel', 'Painel escuro'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={layout === value}
                onClick={() => setLayout(value)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm',
                  layout === value ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          <div className="flex flex-col gap-3">
            {buildings.map((building) => (
              <Row key={building.id} building={building} />
            ))}
          </div>
        )}

        {!loading && buildings.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum empreendimento cadastrado.</p>
        )}
      </div>
    </BuilderDashboardShell>
  )
}
