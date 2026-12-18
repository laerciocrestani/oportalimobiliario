import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRightIcon, BanknoteIcon, Building2Icon, IdCardIcon, PercentIcon, PlusIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DashboardShell } from '@/components/layout/DashboardShell'
import { adminApi, type Amenity, type InccIndex, type Paginated, type Tenant } from '@/lib/api'

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'] as const
const UNAVAILABLE = 'Ainda sem consolidado'

type InccSnapshot = {
  label: string
  value: string
  detail: string
}

function monthIndex(competence: string): number | null {
  const match = /^(\d{4})-(\d{2})/.exec(competence)

  if (!match) {
    return null
  }

  const month = Number(match[2])

  return month >= 1 && month <= 12 ? month - 1 : null
}

function competenceKey(competence: string): string | null {
  const match = /^(\d{4})-(\d{2})/.exec(competence)

  return match ? `${match[1]}-${match[2]}` : null
}

function formatPercent(value: number): string {
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: 'exceptZero',
  }).format(value)

  return `${formatted}%`
}

function formatIndex(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function inccSnapshot(indices: InccIndex[]): InccSnapshot {
  const sorted = indices.toSorted((a, b) => a.competence.localeCompare(b.competence))
  const current = sorted.at(-1)

  if (!current) {
    return {
      label: 'INCC-M vigente',
      value: '—',
      detail: 'Nenhum índice publicado',
    }
  }

  const month = monthIndex(current.competence)
  const label = month === null ? 'INCC-M vigente' : `INCC-M vigente (${MONTHS[month]})`
  const currentValue = Number(current.value)
  const previous = sorted.at(-2)
  const previousValue = previous ? Number(previous.value) : Number.NaN
  const key = competenceKey(current.competence)
  const year = key ? Number(key.slice(0, 4)) : Number.NaN
  const monthNumber = month === null ? Number.NaN : month + 1
  const baseKey =
    Number.isFinite(year) && Number.isFinite(monthNumber)
      ? `${year - 1}-${String(monthNumber).padStart(2, '0')}`
      : null
  const base = baseKey ? sorted.find((item) => competenceKey(item.competence) === baseKey) : undefined
  const baseValue = base ? Number(base.value) : Number.NaN
  const accumulated =
    Number.isFinite(currentValue) && Number.isFinite(baseValue) && baseValue !== 0
      ? ((currentValue - baseValue) / baseValue) * 100
      : null

  if (Number.isFinite(currentValue) && Number.isFinite(previousValue) && previousValue !== 0) {
    return {
      label,
      value: formatPercent(((currentValue - previousValue) / previousValue) * 100),
      detail: accumulated === null ? `Número-índice ${formatIndex(currentValue)}` : `Acumulado 12m: ${formatPercent(accumulated)}`,
    }
  }

  return {
    label,
    value: Number.isFinite(currentValue) ? formatIndex(currentValue) : '—',
    detail: 'Número-índice da competência',
  }
}

function KpiCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string
  value: string
  detail: string
  icon: ReactNode
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardDescription>
          <h2 className="text-xs font-medium text-muted-foreground">{label}</h2>
        </CardDescription>
        <CardAction className="text-primary">{icon}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        <p className="text-sm text-muted-foreground tabular-nums">{detail}</p>
      </CardContent>
    </Card>
  )
}

export function AdminHome() {
  const [tenantsPage, setTenantsPage] = useState<Paginated<Tenant> | null>(null)
  const [incc, setIncc] = useState<InccSnapshot | null>(null)
  const [amenities, setAmenities] = useState<Amenity[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    void Promise.allSettled([
      adminApi.listTenants({ per_page: 100 }),
      adminApi.listInccIndices(),
      adminApi.listAmenities(),
    ]).then(([tenantsResult, inccResult, amenitiesResult]) => {
      if (cancelled) {
        return
      }

      if (tenantsResult.status === 'fulfilled') {
        setTenantsPage(tenantsResult.value)
        setError(null)
      } else {
        setError('Faça login como admin para ver a visão geral.')
      }

      setIncc(inccResult.status === 'fulfilled' ? inccSnapshot(inccResult.value) : null)
      setAmenities(amenitiesResult.status === 'fulfilled' ? amenitiesResult.value : null)
    })

    return () => {
      cancelled = true
    }
  }, [])

  const tenants = tenantsPage?.data ?? []
  const activeCount = tenants.filter((tenant) => tenant.active).length
  const inactiveCount = tenants.length - activeCount
  const truncated = (tenantsPage?.last_page ?? 1) > 1
  const tenantTotal = tenantsPage?.total ?? tenants.length
  const activeAmenities = (amenities ?? []).filter((amenity) => amenity.active)
  const inccCard = incc ?? {
    label: 'INCC-M vigente',
    value: tenantsPage ? '—' : '…',
    detail: tenantsPage ? 'Não foi possível carregar o índice' : 'Carregando...',
  }

  return (
    <DashboardShell
      role="admin"
      title="Visão geral"
      actions={
        <Button nativeButton={false} render={<Link to="/tenants" />}>
          <PlusIcon />
          Nova construtora
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <section aria-label="Indicadores da plataforma" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Construtoras ativas"
            value={tenantsPage ? String(truncated ? tenantTotal : activeCount) : '…'}
            detail={
              tenantsPage
                ? truncated
                  ? `${activeCount} ativas nesta página`
                  : inactiveCount === 1
                    ? '1 inativa'
                    : `${inactiveCount} inativas`
                : 'Carregando...'
            }
            icon={<Building2Icon />}
          />
          <KpiCard
            label="Corretores credenciados"
            value="—"
            detail={UNAVAILABLE}
            icon={<IdCardIcon />}
          />
          <KpiCard
            label="VGV transacionado (mês)"
            value="—"
            detail={UNAVAILABLE}
            icon={<BanknoteIcon />}
          />
          <KpiCard
            label={inccCard.label}
            value={inccCard.value}
            detail={inccCard.detail}
            icon={<PercentIcon />}
          />
        </section>

        <section aria-label="Volume na plataforma e módulos" className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Transações na rede</CardTitle>
              <CardDescription>Contratos assinados e novas reservas em todas as construtoras.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{UNAVAILABLE} para o semestre.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Adicionais</CardTitle>
              <CardDescription>
                {amenities ? `${activeAmenities.length} ativos no catálogo` : 'Carregando catálogo...'}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {activeAmenities.length > 0 ? (
                activeAmenities.slice(0, 5).map((amenity) => (
                  <p key={amenity.id} className="text-sm">
                    {amenity.name}
                  </p>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  {amenities ? 'Nenhum adicional ativo.' : 'Carregando...'}
                </p>
              )}
            </CardContent>
            <CardFooter className="justify-end bg-transparent">
              <Link to="/amenities" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                Adicionais
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </CardFooter>
          </Card>
        </section>

        <section aria-label="Atalhos administrativos" className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Construtoras</CardTitle>
              <CardDescription>Gerencie contas, planos e o acesso de cada construtora.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button nativeButton={false} render={<Link to="/tenants" />}>
                Ver construtoras
              </Button>
            </CardContent>
          </Card>

          <Card className="h-full">
            <CardHeader>
              <CardTitle>Rede de corretores</CardTitle>
              <CardDescription>CRECI, vínculos com construtoras e histórico de propostas.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Módulo ainda não disponível nesta versão.</p>
            </CardContent>
          </Card>

          <Card className="h-full">
            <CardHeader>
              <CardTitle>INCC-M e adicionais</CardTitle>
              <CardDescription>Publique o índice mensal e mantenha o catálogo de adicionais.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button nativeButton={false} render={<Link to="/incc" />}>
                Atualizar INCC-M
              </Button>
              <Button variant="outline" nativeButton={false} render={<Link to="/activity" />}>
                Ver atividade
              </Button>
            </CardContent>
          </Card>
        </section>

        <section aria-label="Construtoras" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">Construtoras</h2>
            <Link to="/tenants" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              Ver todas
              <ArrowRightIcon className="size-3.5" />
            </Link>
          </div>

          <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Construtora</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">
                      {tenantsPage ? 'Nenhuma construtora cadastrada.' : 'Carregando...'}
                    </TableCell>
                  </TableRow>
                ) : (
                  tenants.map((tenant) => (
                    <TableRow key={tenant.id}>
                      <TableCell>
                        <Link to={`/tenants/${tenant.id}/edit`} className="font-medium hover:underline">
                          {tenant.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{tenant.primary_email ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant={tenant.active ? 'default' : 'outline'}>
                          {tenant.active ? 'Ativa' : 'Inativa'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>
    </DashboardShell>
  )
}
