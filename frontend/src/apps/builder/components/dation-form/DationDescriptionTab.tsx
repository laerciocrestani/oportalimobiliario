import { useDationForm } from '@/apps/builder/components/dation-form/DationFormProvider'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export function DationDescriptionTab() {
  const { state, actions } = useDationForm()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Descrição</h2>
        <p className="text-sm text-muted-foreground">Texto livre. Pode ficar vazio.</p>
      </div>
      <Label htmlFor="dation-description">Descritivo</Label>
      <Textarea
        id="dation-description"
        rows={8}
        value={state.description}
        onChange={(event) => actions.setDescription(event.target.value)}
        placeholder="Descreva o imóvel. O texto é opcional."
      />
    </div>
  )
}
