import { useDationForm } from '@/apps/builder/components/dation-form/DationFormProvider'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

export function DationPhotosTab() {
  const { state, actions } = useDationForm()
  const photos = state.media.toSorted((a, b) => a.sort_order - b.sort_order || a.id - b.id)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Fotos</h2>
        <p className="text-sm text-muted-foreground">A primeira da ordem é a capa. JPEG, PNG ou WebP.</p>
      </div>
      {state.dationId ? null : (
        <p className="text-sm text-muted-foreground">Salve a ficha antes de enviar fotos.</p>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="dation-photo">Enviar foto</Label>
        <input
          id="dation-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file || !state.dationId) {
              return
            }
            actions.uploadMedia(file)
          }}
        />
      </div>
      {photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma foto.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {photos.map((photo, index) => (
            <li key={photo.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
              <p className="text-sm">
                {photo.original_name}
                {index === 0 ? <span className="ml-2 font-medium">Capa</span> : null}
              </p>
              <div className="flex gap-2">
                {index > 0 ? (
                  <Button type="button" variant="outline" onClick={() => actions.moveMedia(index, -1)}>
                    Mover {photo.original_name} para cima
                  </Button>
                ) : null}
                <Button type="button" variant="outline" onClick={() => actions.removeMedia(photo.id)}>
                  Excluir {photo.original_name}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
