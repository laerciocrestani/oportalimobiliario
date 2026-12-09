import { FileTextIcon, ImageIcon, SlidersHorizontalIcon, AlignLeftIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { publishReasons, useDationForm, type DationTab } from '@/apps/builder/components/dation-form/DationFormProvider'
import { Button } from '@/components/ui/button'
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
          <Button variant="outline" nativeButton={false} render={<Link to="/dations" />}>
            Voltar
          </Button>
          <Button type="submit" disabled={state.saving || state.loading}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
