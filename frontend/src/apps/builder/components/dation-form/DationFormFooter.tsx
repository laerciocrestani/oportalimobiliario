import { FileTextIcon, ImageIcon, SlidersHorizontalIcon, AlignLeftIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDationForm, type DationTab } from '@/apps/builder/components/dation-form/DationFormProvider'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const tabs: Array<{ id: DationTab; label: string; icon: typeof FileTextIcon }> = [
  { id: 'general', label: 'Geral', icon: FileTextIcon },
  { id: 'features', label: 'Características', icon: SlidersHorizontalIcon },
  { id: 'description', label: 'Descrição', icon: AlignLeftIcon },
  { id: 'photos', label: 'Fotos', icon: ImageIcon },
]

export function DationFormFooter() {
  const { state, actions } = useDationForm()
  const submitLabel = state.saving ? 'Salvando...' : 'Salvar'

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
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="outline" nativeButton={false} render={<Link to="/dations" />}>
          Voltar
        </Button>
        <Button type="submit" disabled={state.saving || state.loading}>
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
