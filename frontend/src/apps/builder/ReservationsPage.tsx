import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { useBuilderPermissions } from '@/apps/builder/hooks/use-builder-permissions'
import { ReservationCancelDialog } from '@/components/reservations/ReservationCancelDialog'
import { ReservationKanbanBoard } from '@/components/reservations/ReservationKanbanBoard'
import { ReservationProgressDialog } from '@/components/reservations/ReservationProgressDialog'
import { kanbanProcessHint } from '@/components/reservations/reservation-kanban'
import {
  ApiRequestError,
  builderApi,
  type BuilderReservationListItem,
  type ReservationKanbanColumn,
} from '@/lib/api'
import { notifyReservationBadgeRefresh } from '@/lib/reservation-badge-events'

export function ReservationsPage() {
  const { permissions, loading: permissionsLoading } = useBuilderPermissions()
  const [reservations, setReservations] = useState<BuilderReservationListItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<number | null>(null)
  const [cancelTarget, setCancelTarget] = useState<BuilderReservationListItem | null>(null)
  const [timelineReservationId, setTimelineReservationId] = useState<number | null>(null)
  const [timelineOpen, setTimelineOpen] = useState(false)
  const loadRequestId = useRef(0)

  const canManage = permissions.includes('reservations.cancel')
  const [witnessAccess, setWitnessAccess] = useState(false)
  const canAccess = canManage || witnessAccess

  async function load() {
    const requestId = ++loadRequestId.current

    try {
      setError(null)

      if (canManage) {
        setWitnessAccess(false)
        const items = await builderApi.listReservations()

        if (requestId !== loadRequestId.current) {
          return
        }

        setReservations(items)
        return
      }

      const payload = await builderApi.pendingActionsCount()

      if (requestId !== loadRequestId.current) {
        return
      }

      setWitnessAccess(payload.witness_scope)

      if (!payload.witness_scope) {
        setReservations([])
        return
      }

      const items = await builderApi.listReservations()

      if (requestId !== loadRequestId.current) {
        return
      }

      setReservations(items)
    } catch {
      if (requestId !== loadRequestId.current) {
        return
      }

      setError('Não foi possível carregar as reservas.')
    } finally {
      if (requestId === loadRequestId.current) {
        setLoading(false)
      }
    }
  }

  const reloadKey = permissionsLoading ? null : canManage
  const [previousReloadKey, setPreviousReloadKey] = useState(reloadKey)

  if (previousReloadKey !== reloadKey) {
    setPreviousReloadKey(reloadKey)

    if (reloadKey !== null) {
      setLoading(true)
      setError(null)

      if (reloadKey) {
        setWitnessAccess(false)
      }
    }
  }

  useEffect(() => {
    if (permissionsLoading) {
      return
    }

    const requestId = ++loadRequestId.current
    let cancelled = false
    const pending = canManage
      ? builderApi.listReservations().then((items) => ({
          items,
          witness: false,
        }))
      : builderApi.pendingActionsCount().then(async (payload) => {
          if (!payload.witness_scope) {
            return { items: [] as BuilderReservationListItem[], witness: false }
          }

          return {
            items: await builderApi.listReservations(),
            witness: true,
          }
        })

    void pending
      .then((result) => {
        if (cancelled || requestId !== loadRequestId.current) {
          return
        }

        setWitnessAccess(result.witness)
        setReservations(result.items)
      })
      .catch(() => {
        if (cancelled || requestId !== loadRequestId.current) {
          return
        }

        setError('Não foi possível carregar as reservas.')
      })
      .finally(() => {
        if (!cancelled && requestId === loadRequestId.current) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [canManage, permissionsLoading])

  async function handleCancel(reason: string) {
    const reservation = cancelTarget
    if (reservation === null) {
      return
    }

    try {
      setError(null)
      setCancellingId(reservation.id)
      await builderApi.moveReservationKanban(reservation.id, 'cancelled', reason)
      await load()
      notifyReservationBadgeRefresh()
    } catch {
      throw new Error('cancel_failed')
    } finally {
      setCancellingId(null)
    }
  }

  function handleOpenTimeline(reservationId: number) {
    setTimelineReservationId(reservationId)
    setTimelineOpen(true)
  }

  function handleProcessRequired(reservation: BuilderReservationListItem, action?: string) {
    toast.warning('Não é possível avançar ainda', {
      description: kanbanProcessHint(action ?? reservation.pending_action),
    })
    handleOpenTimeline(reservation.id)
  }

  async function handleMove(reservation: BuilderReservationListItem, column: ReservationKanbanColumn) {
    if (column === 'cancelled') {
      setCancelTarget(reservation)
      return
    }

    try {
      setError(null)
      await builderApi.moveReservationKanban(reservation.id, column)
      await load()
      notifyReservationBadgeRefresh()
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.code === 'action_required') {
        handleProcessRequired(reservation, caught.action)
        return
      }

      toast.error(caught instanceof Error ? caught.message : 'Não foi possível mover a reserva.')
    }
  }

  if (permissionsLoading || (loading && !canAccess)) {
    return (
      <BuilderDashboardShell title="Reservas">
        <p className="text-sm text-muted-foreground">Carregando reservas...</p>
      </BuilderDashboardShell>
    )
  }

  if (!canAccess) {
    return (
      <BuilderDashboardShell title="Reservas">
        <p className="text-sm text-muted-foreground">
          Você não tem permissão para visualizar reservas.
        </p>
      </BuilderDashboardShell>
    )
  }

  return (
    <BuilderDashboardShell title="Reservas" fill>
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {error ? <p className="shrink-0 text-sm text-destructive">{error}</p> : null}

        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando reservas...</p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <ReservationKanbanBoard
              profile="builder"
              reservations={reservations}
              cancellingId={cancellingId}
              canCancel={canManage}
              onOpen={handleOpenTimeline}
              onCancel={setCancelTarget}
              onMove={handleMove}
              onProcessRequired={handleProcessRequired}
            />
          </div>
        )}
      </div>

      <ReservationCancelDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null)
          }
        }}
        clientName={cancelTarget?.client?.name}
        onConfirm={handleCancel}
      />

      <ReservationProgressDialog
        profile="builder"
        reservationId={timelineReservationId}
        open={timelineOpen}
        onOpenChange={setTimelineOpen}
        onTimelineRefresh={() => void load()}
      />
    </BuilderDashboardShell>
  )
}
