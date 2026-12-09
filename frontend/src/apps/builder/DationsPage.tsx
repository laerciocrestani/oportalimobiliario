import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PlusIcon } from 'lucide-react'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { formatPrice } from '@/apps/builder/lib/format-price'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { builderApi, type DationKind, type DationListItem, type DationStatus } from '@/lib/api'

const kindLabels: Record<DationKind, string> = {
  land: 'Terreno',
  house: 'Casa',
  apartment: 'Apartamento',
}

const statusLabels: Record<DationStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
}

function kindLabel(kind: DationKind | null): string {
  if (kind === null) {
    return 'Sem tipo'
  }

  return kindLabels[kind]
}

export function DationsPage() {
  const [dations, setDations] = useState<DationListItem[]>([])
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<DationListItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function load(q: string, nextPage: number) {
    try {
      const trimmed = q.trim()
      const result = await builderApi.listDations({
        q: trimmed === '' ? undefined : trimmed,
        page: nextPage,
      })
      setError(null)
      setDations(result.data)
      setPage(result.current_page)
      setLastPage(result.last_page)
    } catch {
      setError('Não foi possível carregar as dações.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    void builderApi.listDations({ page: 1 })
      .then((result) => {
        if (!active) {
          return
        }

        setDations(result.data)
        setPage(result.current_page)
        setLastPage(result.last_page)
      })
      .catch(() => {
        if (active) {
          setError('Não foi possível carregar as dações.')
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    setSubmittedQuery(query)
    void load(query, 1)
  }

  async function confirmDelete() {
    if (pendingDelete === null) {
      return
    }

    setDeleting(true)
    setError(null)

    try {
      await builderApi.deleteDation(pendingDelete.id)
      const nextPage = dations.length === 1 && page > 1 ? page - 1 : page
      setPendingDelete(null)
      await load(submittedQuery, nextPage)
    } catch {
      setError('Não foi possível excluir a ficha.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <BuilderDashboardShell
      title="Dações"
      actions={
        <Button nativeButton={false} render={<Link to="/dations/new" />}>
          <PlusIcon />
          Nova dação
        </Button>
      }
    >
      <form className="mb-4 flex flex-wrap items-end gap-3" onSubmit={handleSearch}>
        <div className="flex min-w-64 flex-1 flex-col gap-1.5">
          <Label htmlFor="dations-search">Buscar por endereço</Label>
          <Input
            id="dations-search"
            value={query}
            placeholder="Logradouro, número, bairro, cidade ou UF"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button type="submit">Buscar</Button>
      </form>

      {error ? (
        <p className="mb-4 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : dations.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma dação encontrada.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {dations.map((dation) => (
            <li key={dation.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <Link className="font-medium hover:underline" to={`/dations/${dation.id}`}>
                  {dation.label}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {kindLabel(dation.kind)} · {formatPrice(dation.price_brl)} · {statusLabels[dation.status]}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPendingDelete(dation)}
              >
                Excluir {dation.label}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {lastPage > 1 ? (
        <div className="mt-4 flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || loading || deleting}
            onClick={() => void load(submittedQuery, page - 1)}
          >
            Anterior
          </Button>
          <p className="text-sm text-muted-foreground">
            Página {page} de {lastPage}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= lastPage || loading || deleting}
            onClick={() => void load(submittedQuery, page + 1)}
          >
            Próxima
          </Button>
        </div>
      ) : null}

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setPendingDelete(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir esta ficha?</DialogTitle>
            <DialogDescription>
              {pendingDelete ? `${pendingDelete.label} sai da lista. Esta ação não desfaz.` : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingDelete(null)} disabled={deleting}>
              Cancelar
            </Button>
            <Button type="button" onClick={() => void confirmDelete()} disabled={deleting}>
              Confirmar exclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </BuilderDashboardShell>
  )
}
