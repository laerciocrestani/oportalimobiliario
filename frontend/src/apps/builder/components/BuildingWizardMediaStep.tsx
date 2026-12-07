import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { BuildingMediaGallery } from '@/apps/builder/components/BuildingMediaGallery'
import { type ListingStatus } from '@/apps/builder/lib/building-card'

type BuildingWizardMediaStepProps = {
  buildingId: string
  description: string
  status: ListingStatus
  generating: boolean
  generateHint: string | null
  onDescriptionChange: (value: string) => void
  onStatusChange: (status: ListingStatus) => void
  onGenerate: () => void
}

export function BuildingWizardMediaStep({
  buildingId,
  description,
  status,
  generating,
  generateHint,
  onDescriptionChange,
  onStatusChange,
  onGenerate,
}: BuildingWizardMediaStepProps) {
  return (
    <div className="flex flex-col gap-6">
      <BuildingMediaGallery buildingId={buildingId} showFloorPlans={false} />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <Label htmlFor="wizard-building-description">Descritivo</Label>
          <Button type="button" variant="outline" size="sm" disabled={generating} onClick={onGenerate}>
            {generating ? 'Gerando...' : 'Gerar descrição com IA'}
          </Button>
        </div>
        <Textarea
          id="wizard-building-description"
          rows={8}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="Descreva o empreendimento para o portal. Você pode gerar um texto e editar depois."
        />
        {generateHint ? <p className="text-sm text-destructive">{generateHint}</p> : null}
      </div>

      <div className="flex max-w-xs flex-col gap-2">
        <Label htmlFor="wizard-listing-status">Situação</Label>
        <select
          id="wizard-listing-status"
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          value={status}
          onChange={(event) => onStatusChange(event.target.value as ListingStatus)}
        >
          <option value="draft">Rascunho</option>
          <option value="published">Publicado</option>
          <option value="inactive">Inativo</option>
        </select>
      </div>
      <p className="text-sm text-muted-foreground">
        Rascunho e inativo ficam fora do portal. Só publicado aparece para o público. Vender as unidades
        não inativa o empreendimento. Unidade sem preço não entra na reserva.
      </p>
    </div>
  )
}
