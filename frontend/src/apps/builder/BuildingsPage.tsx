import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlusIcon } from 'lucide-react'
import { BuildingFloorsDialog } from '@/apps/builder/components/BuildingFloorsDialog'
import {
  buildingCategoryLabels,
  buildingFormLabels,
  formatBuildingAddress,
  formatCountRange,
  formatPriceRange,
} from '@/apps/builder/lib/building-card'
import { unitStatusLegend } from '@/apps/builder/lib/unit-status'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BuildingCoverImage } from '@/components/buildings/BuildingCoverImage'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { useBuilderPermissions } from '@/apps/builder/hooks/use-builder-permissions'
import { builderApi, type Building } from '@/lib/api'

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

function CardFact({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2 min-w-0' : 'min-w-0'}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium tabular-nums">{value}</dd>
    </div>
  )
}

function BuildingCard({ building }: { building: Building }) {
  const summary = building.units_summary
  const card = building.list_card
  const form = building.form ?? 'vertical'
  const href = buildingHref(building)
  const address = formatBuildingAddress(building)

  return (
    <Card className="h-full overflow-hidden">
      <Link to={href} className="relative block transition-opacity hover:opacity-90">
        <BuildingCoverImage
          buildingId={building.id}
          coverImage={building.cover_image}
          alt={building.name}
          fetchBlob={builderApi.fetchBuildingMediaBlob}
        />
        <Badge
          className="absolute right-3 top-3"
          variant={building.published ? 'default' : 'secondary'}
        >
          {building.published ? 'Publicado' : 'Rascunho'}
        </Badge>
      </Link>
      <CardHeader>
        <CardTitle className="text-base">
          <Link to={href} className="hover:underline">
            {building.name}
          </Link>
        </CardTitle>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline">{buildingFormLabels[form]}</Badge>
          <Badge variant="outline">{buildingCategoryLabels[building.category ?? 'residential']}</Badge>
          <Badge variant="outline">{building.price_mode === 'fixed' ? 'Valor fixo' : 'INCC'}</Badge>
        </div>
        {address ? <CardDescription>{address}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {form === 'vertical' ? (
            <>
              <CardFact label="Torres" value={String(card?.towers_count ?? 0)} />
              <CardFact
                label="Pavimentos"
                value={card?.floors_above ? formatCountRange(card.floors_above) : '—'}
              />
              <CardFact label="Subsolos" value={card?.basements ? formatCountRange(card.basements) : '—'} />
            </>
          ) : (
            <CardFact label="Quadras" value={String(card?.blocks_count ?? 0)} />
          )}
          <CardFact
            wide
            label="Faixa de valor"
            value={formatPriceRange(card?.price_min ?? null, card?.price_max ?? null)}
          />
        </dl>

        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{summary?.total ?? 0} unidades no total</p>
          {summary && summary.total > 0 ? (
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {unitStatusLegend.map(({ status, label, color }) => (
                <span key={status} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className={`size-2 rounded-full ${color}`} />
                  {summary[status]} {label.toLowerCase()}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {building.published ? 'Nenhuma unidade cadastrada' : 'Continuar cadastro'}
            </p>
          )}
        </div>

        <BuildingFloorsDialog building={building} />
      </CardContent>
    </Card>
  )
}

export function BuildingsPage() {
  const { can } = useBuilderPermissions()
  const [buildings, setBuildings] = useState<Building[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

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

        <div className="flex flex-wrap gap-3">
          {unitStatusLegend.map(({ status, label, color }) => (
            <span key={status} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={`size-2.5 rounded-full ${color}`} />
              {label}
            </span>
          ))}
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {buildings.map((building) => (
              <BuildingCard key={building.id} building={building} />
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
