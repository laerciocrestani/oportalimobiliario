import { useState } from 'react'
import { FileTextIcon, ImageIcon, SlidersHorizontalIcon, AlignLeftIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { publishReasons } from '@/apps/builder/components/dation-form/dation-form-fields'
import { useDationForm, type DationTab } from '@/apps/builder/components/dation-form/DationFormProvider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const tabs: Array<{ id: DationTab; label: string; icon: typeof FileTextIcon }> = [
  { id: 'general', label: 'Geral', icon: FileTextIcon },
  { id: 'features', label: 'Características', icon: SlidersHorizontalIcon },
  { id: 'description', label: 'Descrição', icon: AlignLeftIcon },
  { id: 'photos', label: 'Fotos', icon: ImageIcon },
]

const statusLabel = {
  draft: 'Rascunho',
  published: 'Publicado',
} as const

export function DationFormFooter() {
  const { state, actions } = useDationForm()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const submitLabel = state.saving ? 'Salvando...' : 'Salvar'
  const reasons = state.loading ? [] : publishReasons(state.fields, state.media.length)
  const canPublish = Boolean(state.dationId)
    && !state.loading
    && !state.saving
    && !state.publishing
    && reasons.length === 0

  return (
    <div className="flex shrink-0 items-center gap-4 border-t pt-4">
      <ol className="flex min-w-0 flex-1 items-center gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const current = state.tab === tab.id

          return (
            <li key={tab.id}>
              <Button
                type="button"
                variant="ghost"
                aria-current={current ? 'page' : undefined}
                className={cn('h-auto px-2', current && 'bg-muted')}
                onClick={() => actions.selectTab(tab.id)}
              >
                <Icon aria-hidden />
                {tab.label}
              </Button>
            </li>
          )
        })}
      </ol>
      <div className="flex shrink-0 flex-col items-end gap-2">
        {state.status === 'draft' && reasons.length > 0 ? (
          <ul className="max-w-sm text-right text-sm text-muted-foreground">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : null}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{statusLabel[state.status]}</span>
          {state.status === 'published' ? (
            <Button type="button" variant="outline" disabled={state.publishing || state.loading} onClick={actions.unpublish}>
              Voltar para rascunho
            </Button>
          ) : (
            <Button type="button" disabled={!canPublish} onClick={actions.publish}>
              {state.publishing ? 'Publicando...' : 'Publicar'}
            </Button>
          )}
          {state.dationId ? (
            <Button
              type="button"
              variant="outline"
              disabled={state.deleting || state.loading}
              onClick={() => setConfirmingDelete(true)}
            >
              Excluir
            </Button>
          ) : null}
          <Button variant="outline" nativeButton={false} render={<Link to="/dations" />}>
            Voltar
          </Button>
          <Button type="submit" disabled={state.saving || state.loading}>
            {submitLabel}
          </Button>
        </div>
      </div>
      <Dialog
        open={confirmingDelete}
        onOpenChange={(open) => {
          if (!open && !state.deleting) {
            setConfirmingDelete(false)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir esta ficha?</DialogTitle>
            <DialogDescription>
              A ficha sai da lista. Esta ação não desfaz.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmingDelete(false)} disabled={state.deleting}>
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={state.deleting}
              onClick={() => {
                void actions.remove().finally(() => setConfirmingDelete(false))
              }}
            >
              Confirmar exclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
