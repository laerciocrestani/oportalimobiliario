import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRightIcon,
  BookmarkCheckIcon,
  Building2Icon,
  ChevronRightIcon,
  ClipboardListIcon,
  FileTextIcon,
  HandshakeIcon,
  PlusIcon,
  UserPlusIcon,
  WalletIcon,
} from 'lucide-react'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { useBuilderPermissions } from '@/apps/builder/hooks/use-builder-permissions'
import { formatPrice } from '@/apps/builder/lib/format-price'
import { kanbanColumnLabel } from '@/components/reservations/reservation-kanban'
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
import { formatRelativeTimePtBr } from '@/lib/format-relative-time'
import {
  builderApi,
  type Building,
  type BuilderReservationListItem,
  type DationListItem,
  type PendingBroker,
  type ReservationKanbanColumn,
} from '@/lib/api'

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'] as const
const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const
const ACTIVE_COLUMNS = new Set<ReservationKanbanColumn>([
  'pre_reservation',
  'proposal_review',
  'proposal_formalization',
  'docs_deposit',
  'contract',
])

type MonthBucket = {
  key: string
  label: string
  sold: number
  reserved: number
}

function formatCount(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value)
}

function formatShare(part: number, total: number): string {
  if (total <= 0) {
    return '0%'
  }

  return `${new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 0,
  }).format((part / total) * 100)}%`
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : date
}

function lastSixMonths(now: Date): MonthBucket[] {
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)

    return {
      key: monthKey(date),
      label: MONTHS[date.getMonth()] ?? '',
      sold: 0,
      reserved: 0,
    }
  })
}

function soldAt(reservation: BuilderReservationListItem): Date | null {
  if (reservation.kanban_column !== 'sold') {
    return null
  }

  return parseDate(reservation.situation.current.occurred_at) ?? parseDate(reservation.created_at)
}

function salesRhythm(reservations: BuilderReservationListItem[], now: Date): MonthBucket[] {
  const buckets = lastSixMonths(now)
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]))

  for (const reservation of reservations) {
    const created = parseDate(reservation.created_at)

    if (created && reservation.kanban_column !== 'cancelled') {
      const bucket = byKey.get(monthKey(created))

      if (bucket) {
        bucket.reserved += 1
      }
    }

    const sold = soldAt(reservation)

    if (sold) {
      const bucket = byKey.get(monthKey(sold))

      if (bucket) {
        bucket.sold += 1
      }
    }
  }

  return buckets
}

function peakSummary(rhythm: MonthBucket[]): string {
  const peak = rhythm.reduce<MonthBucket | null>((best, bucket) => {
    const volume = bucket.sold + bucket.reserved
    const bestVolume = best ? best.sold + best.reserved : -1

    return volume >= bestVolume ? bucket : best
  }, null)
  const volume = peak ? peak.sold + peak.reserved : 0

  if (!peak || volume === 0) {
    return 'Ainda não há vendas ou reservas neste período.'
  }

  const monthIndex = Number(peak.key.slice(5, 7)) - 1
  const month = MONTH_NAMES[monthIndex] ?? peak.label

  return `${month[0]?.toUpperCase() ?? ''}${month.slice(1)} teve o maior volume: ${countLabel(volume, 'negócio', 'negócios')}.`
}

function statusVariant(column: ReservationKanbanColumn): 'default' | 'secondary' | 'warning' | 'outline' {
  if (column === 'sold') {
    return 'default'
  }

  if (column === 'contract' || column === 'proposal_review') {
    return 'warning'
  }

  if (column === 'cancelled') {
    return 'outline'
  }

  return 'secondary'
}

async function listAllDations(): Promise<DationListItem[]> {
  const first = await builderApi.listDations({ page: 1, per_page: 100 })
  const items = [...first.data]

  for (let page = 2; page <= first.last_page; page += 1) {
    const next = await builderApi.listDations({ page, per_page: 100 })
    items.push(...next.data)
  }

  return items
}

function KpiCard({
  label,
  value,
  detail,
  icon,
  badge,
}: {
  label: string
  value: string
  detail: string
  icon: ReactNode
  badge?: ReactNode
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex size-9 items-center justify-center rounded-md bg-muted text-primary">{icon}</div>
        {badge ? <CardAction>{badge}</CardAction> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <h2 className="text-xs font-medium text-muted-foreground">{label}</h2>
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        <p className="text-sm text-muted-foreground tabular-nums">{detail}</p>
      </CardContent>
    </Card>
  )
}

function ShortcutHeader({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <CardHeader className="flex flex-row items-start gap-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">{icon}</div>
      <div className="flex min-w-0 flex-col gap-1">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
    </CardHeader>
  )
}

function AttentionRow({
  to,
  icon,
  title,
  detail,
}: {
  to: string
  icon: ReactNode
  title: string
  detail: string
}) {
  return (
    <Link to={to} className="flex items-center justify-between gap-2 rounded-md px-1 py-2 hover:bg-muted">
      <span className="flex min-w-0 items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-primary">{icon}</span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{title}</span>
          <span className="truncate text-xs text-muted-foreground">{detail}</span>
        </span>
      </span>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}

export function BuilderHome() {
  const { can, loading, user } = useBuilderPermissions()
  const [buildings, setBuildings] = useState<Building[] | null>(null)
  const [reservations, setReservations] = useState<BuilderReservationListItem[] | null>(null)
  const [dations, setDations] = useState<DationListItem[] | null>(null)
  const [pendingBrokers, setPendingBrokers] = useState<PendingBroker[] | null>(null)
  const [reservationsDenied, setReservationsDenied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canViewBuildings = can('buildings.view')
  const canManageBuildings = can('buildings.manage')
  const canManageContracts = can('contracts.manage')
  const canManageDations = can('dations.manage')
  const canSendInvites = can('invites.send')
  const canManageAccess = can('access.manage')
  const canManageTeam = can('team.manage')

  useEffect(() => {
    if (loading) {
      return
    }

    let cancelled = false

    const buildingsRequest = canViewBuildings
      ? builderApi.listBuildings()
      : Promise.resolve<Building[] | null>(null)
    const dationsRequest = canManageDations ? listAllDations() : Promise.resolve<DationListItem[] | null>(null)
    const brokersRequest = canSendInvites
      ? builderApi.listPendingBrokers()
      : Promise.resolve<PendingBroker[] | null>(null)

    void Promise.allSettled([
      buildingsRequest,
      builderApi.listReservations(),
      dationsRequest,
      brokersRequest,
    ]).then(([buildingsResult, reservationsResult, dationsResult, brokersResult]) => {
      if (cancelled) {
        return
      }

      if (buildingsResult.status === 'fulfilled') {
        setBuildings(buildingsResult.value)
      } else if (canViewBuildings) {
        setBuildings([])
        setError('Não foi possível carregar os empreendimentos.')
      }

      if (reservationsResult.status === 'fulfilled') {
        setReservations(reservationsResult.value)
        setReservationsDenied(false)
      } else {
        setReservations([])
        setReservationsDenied(true)
      }

      if (dationsResult.status === 'fulfilled') {
        setDations(dationsResult.value)
      } else if (canManageDations) {
        setDations([])
      }

      if (brokersResult.status === 'fulfilled') {
        setPendingBrokers(brokersResult.value)
      } else if (canSendInvites) {
        setPendingBrokers([])
      }
    })

    return () => {
      cancelled = true
    }
  }, [canManageDations, canSendInvites, canViewBuildings, loading])

  const totals = useMemo(() => {
    return (buildings ?? []).reduce(
      (acc, building) => {
        const units = building.units_summary

        return {
          total: acc.total + (units?.total ?? 0),
          available: acc.available + (units?.available ?? 0),
          active: acc.active + (building.published ? 1 : 0),
        }
      },
      { total: 0, available: 0, active: 0 },
    )
  }, [buildings])

  const now = new Date()
  const activeReservations = (reservations ?? []).filter((reservation) => ACTIVE_COLUMNS.has(reservation.kanban_column))
  const contractReservations = (reservations ?? []).filter((reservation) => reservation.kanban_column === 'contract')
  const awaitingContract = (reservations ?? []).filter((reservation) => reservation.pending_action === 'issue_contract')
  const actionReservations = (reservations ?? []).filter((reservation) => reservation.needs_action)
  const draftDations = (dations ?? []).filter((dation) => dation.status === 'draft')
  const rhythm = reservations ? salesRhythm(reservations, now) : []
  const rhythmMax = rhythm.reduce((max, bucket) => Math.max(max, bucket.sold, bucket.reserved), 0)
  const soldThisMonth = rhythm.at(-1)?.sold ?? 0
  const recentReservations = (reservations ?? []).slice(0, 5)
  const canSeeReservations = reservations !== null && !reservationsDenied
  const pendingBrokerCount = pendingBrokers?.length ?? 0
  const approvalCount = (canSeeReservations ? actionReservations.length : 0) + (canSendInvites ? pendingBrokerCount : 0)
  const currentMonth = MONTH_NAMES[now.getMonth()] ?? ''
  const greetingName = user?.name?.trim()

  const salesValue = reservations === null ? '…' : canSeeReservations ? countLabel(soldThisMonth, 'unidade', 'unidades') : '—'
  const salesDetail =
    reservations === null
      ? 'Carregando...'
      : canSeeReservations
        ? `${soldThisMonth === 1 ? 'vendida' : 'vendidas'} em ${currentMonth}`
        : 'Sem acesso às reservas'

  const availableValue = !canViewBuildings
    ? '—'
    : buildings
      ? countLabel(totals.available, 'unidade', 'unidades')
      : '…'
  const availableDetail = !canViewBuildings
    ? 'Sem permissão para ver o estoque'
    : buildings
      ? `De ${formatCount(totals.total)} imóveis no total`
      : 'Carregando...'

  const reservationsValue =
    reservations === null ? '…' : canSeeReservations ? countLabel(activeReservations.length, 'reserva', 'reservas') : '—'
  const reservationsDetail =
    reservations === null
      ? 'Carregando...'
      : canSeeReservations
        ? `${formatCount(awaitingContract.length)} aguardando gerar contrato`
        : 'Sem acesso às reservas'

  const approvalsReady =
    (reservations !== null || reservationsDenied) && (!canSendInvites || pendingBrokers !== null)
  const approvalsValue = !approvalsReady
    ? '…'
    : canSeeReservations || canSendInvites
      ? countLabel(approvalCount, 'pendência', 'pendências')
      : '—'
  const approvalsDetail = !approvalsReady
    ? 'Carregando...'
    : canSeeReservations || canSendInvites
      ? `${countLabel(canSeeReservations ? actionReservations.length : 0, 'reserva', 'reservas')} e ${countLabel(canSendInvites ? pendingBrokerCount : 0, 'corretor', 'corretores')}`
      : 'Sem pendências para este acesso'

  const attentionRows = [
    canSeeReservations
      ? {
          to: '/reservations',
          icon: <ClipboardListIcon className="size-4" />,
          title: countLabel(contractReservations.length, 'contrato', 'contratos'),
          detail: 'Aguardando assinatura',
        }
      : null,
    canManageDations && dations !== null
      ? {
          to: '/dations',
          icon: <WalletIcon className="size-4" />,
          title: countLabel(draftDations.length, 'dação em rascunho', 'dações em rascunho'),
          detail: 'Revisar e publicar',
        }
      : null,
    canSendInvites && pendingBrokers !== null
      ? {
          to: '/invites',
          icon: <UserPlusIcon className="size-4" />,
          title: countLabel(pendingBrokerCount, 'novo corretor', 'novos corretores'),
          detail: 'Liberar acesso ao espelho',
        }
      : null,
  ].filter((row) => row !== null)

  return (
    <BuilderDashboardShell
      title="Visão geral"
      actions={
        canManageBuildings ? (
          <Button nativeButton={false} render={<Link to="/buildings" />}>
            <PlusIcon />
            Novo empreendimento
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <section aria-label="Resumo do dia" className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold tracking-tight">
              {greetingName ? `Olá, ${greetingName} — resumo de hoje` : 'Olá — resumo de hoje'}
            </h2>
            <p className="text-sm text-muted-foreground">
              Acompanhe suas vendas, imóveis disponíveis e o que precisa de aprovação agora.
            </p>
          </div>
          {canViewBuildings ? (
            <p className="text-sm text-muted-foreground">
              {buildings === null
                ? 'Carregando empreendimentos...'
                : countLabel(totals.active, 'empreendimento ativo', 'empreendimentos ativos')}
            </p>
          ) : null}
        </section>

        <section aria-label="Números principais" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Vendas do mês" value={salesValue} detail={salesDetail} icon={<WalletIcon className="size-4" />} />
          <KpiCard
            label="Imóveis disponíveis"
            value={availableValue}
            detail={availableDetail}
            icon={<Building2Icon className="size-4" />}
            badge={
              canViewBuildings && buildings ? (
                <span className="text-xs text-muted-foreground tabular-nums">{formatShare(totals.available, totals.total)} livre</span>
              ) : null
            }
          />
          <KpiCard
            label="Reservas ativas"
            value={reservationsValue}
            detail={reservationsDetail}
            icon={<BookmarkCheckIcon className="size-4" />}
            badge={<span className="text-xs text-muted-foreground">Em andamento</span>}
          />
          <KpiCard
            label="Para aprovar hoje"
            value={approvalsValue}
            detail={approvalsDetail}
            icon={<ClipboardListIcon className="size-4" />}
            badge={approvalCount > 0 ? <Badge variant="warning">Ação</Badge> : null}
          />
        </section>

        <section aria-label="Atenção imediata e ritmo de vendas" className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Precisa da sua atenção</CardTitle>
              <CardDescription>Resolva as pendências por ordem de prioridade.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col divide-y">
              {attentionRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {reservations === null ? 'Carregando...' : 'Nada pendente para este acesso.'}
                </p>
              ) : (
                attentionRows.map((row) => <AttentionRow key={row.to} {...row} />)
              )}
            </CardContent>
            <CardFooter className="justify-end">
              <Link to="/activity" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                Ver histórico
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </CardFooter>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Vendas e reservas nos últimos 6 meses</CardTitle>
              <CardDescription>
                {reservations === null
                  ? 'Carregando...'
                  : canSeeReservations
                    ? peakSummary(rhythm)
                    : 'Sem acesso às reservas.'}
              </CardDescription>
              <CardAction className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-chart-4" />
                  Vendidas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-chart-2" />
                  Reservadas
                </span>
              </CardAction>
            </CardHeader>
            <CardContent>
              {!canSeeReservations && reservations !== null ? (
                <p className="text-sm text-muted-foreground">Sem acesso às reservas.</p>
              ) : reservations === null ? (
                <p className="text-sm text-muted-foreground">Carregando...</p>
              ) : rhythmMax === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma reserva ou venda nos últimos 6 meses.</p>
              ) : (
                <div className="grid grid-cols-6 gap-3 border-t pt-4">
                  {rhythm.map((bucket) => (
                    <div key={bucket.key} className="flex flex-col items-center gap-1">
                      <span className="text-xs text-muted-foreground tabular-nums">{bucket.sold + bucket.reserved}</span>
                      <div className="flex h-32 w-full items-end justify-center gap-1">
                        <div
                          className="w-4 rounded-sm bg-chart-4"
                          style={{ height: `${(bucket.sold / rhythmMax) * 100}%` }}
                          title={`${bucket.label}: ${bucket.sold} vendidas`}
                        />
                        <div
                          className="w-4 rounded-sm bg-chart-2"
                          style={{ height: `${(bucket.reserved / rhythmMax) * 100}%` }}
                          title={`${bucket.label}: ${bucket.reserved} reservadas`}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground">{bucket.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <section aria-label="Atalhos operacionais" className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-3">
          {canViewBuildings ? (
            <Card className="self-stretch">
              <ShortcutHeader
                icon={<Building2Icon className="size-4" />}
                title="Empreendimentos"
                description="Veja o espelho de vendas, preços e unidades livres de cada torre."
              />
              <CardFooter className="mt-auto">
                <Button nativeButton={false} render={<Link to="/buildings" />}>
                  Abrir espelho
                </Button>
              </CardFooter>
            </Card>
          ) : null}

          {canManageContracts || canManageDations ? (
            <Card className="self-stretch">
              <ShortcutHeader
                icon={<FileTextIcon className="size-4" />}
                title="Contratos e dações"
                description="Gere o PDF das reservas aprovadas e avalie propostas com dação."
              />
              <CardFooter className="mt-auto flex flex-wrap gap-2">
                {canManageContracts ? (
                  <Button nativeButton={false} render={<Link to="/contracts" />}>
                    Ver contratos
                  </Button>
                ) : null}
                {canManageDations ? (
                  <Button variant="outline" nativeButton={false} render={<Link to="/dations" />}>
                    Ver dações
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          ) : null}

          {canSendInvites || canManageTeam || canManageAccess ? (
            <Card className="self-stretch">
              <ShortcutHeader
                icon={<HandshakeIcon className="size-4" />}
                title="Corretores e equipe"
                description="Convide corretores parceiros e defina permissões do seu time."
              />
              <CardFooter className="mt-auto flex flex-wrap gap-2">
                {canSendInvites ? (
                  <Button nativeButton={false} render={<Link to="/invites" />}>
                    Convidar corretor
                  </Button>
                ) : null}
                {canManageTeam ? (
                  <Button variant="outline" nativeButton={false} render={<Link to="/team" />}>
                    Ver equipe
                  </Button>
                ) : canManageAccess ? (
                  <Button variant="outline" nativeButton={false} render={<Link to="/brokers" />}>
                    Ver corretores
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          ) : null}
        </section>

        <section aria-label="Últimas movimentações" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">Últimas movimentações</h2>
            {canSeeReservations ? (
              <Link to="/reservations" className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                Ver todas as reservas
                <ArrowRightIcon className="size-3.5" />
              </Link>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Imóvel</TableHead>
                  <TableHead>Corretor responsável</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reservations === null ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      Carregando...
                    </TableCell>
                  </TableRow>
                ) : !canSeeReservations ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      Sem acesso às reservas.
                    </TableCell>
                  </TableRow>
                ) : recentReservations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      Nenhuma reserva registrada.
                    </TableCell>
                  </TableRow>
                ) : (
                  recentReservations.map((reservation) => {
                    const happenedAt = reservation.situation.current.occurred_at ?? reservation.created_at
                    const place = [reservation.unit?.building?.name, reservation.unit?.code].filter(Boolean).join(' · ')

                    return (
                      <TableRow key={reservation.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">{place || '—'}</span>
                            <span className="text-xs text-muted-foreground">{formatRelativeTimePtBr(happenedAt)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{reservation.broker?.name ?? '—'}</TableCell>
                        <TableCell>
                          <Badge variant={statusVariant(reservation.kanban_column)}>
                            {kanbanColumnLabel(reservation.kanban_column)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatPrice(reservation.unit?.price ?? null)}</TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>
    </BuilderDashboardShell>
  )
}
