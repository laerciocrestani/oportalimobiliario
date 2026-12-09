import { useParams } from 'react-router-dom'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { DationDescriptionTab } from '@/apps/builder/components/dation-form/DationDescriptionTab'
import { DationFeaturesTab } from '@/apps/builder/components/dation-form/DationFeaturesTab'
import { DationFormFooter } from '@/apps/builder/components/dation-form/DationFormFooter'
import { DationFormFrame } from '@/apps/builder/components/dation-form/DationFormFrame'
import { DationFormProvider, useDationForm } from '@/apps/builder/components/dation-form/DationFormProvider'
import { DationGeneralTab } from '@/apps/builder/components/dation-form/DationGeneralTab'
import { DationPhotosTab } from '@/apps/builder/components/dation-form/DationPhotosTab'

function DationFormBody() {
  const { state } = useDationForm()

  if (state.loading) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>
  }

  return (
    <>
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-1 [scrollbar-gutter:stable]">
        {state.tab === 'general' ? <DationGeneralTab /> : null}
        {state.tab === 'features' ? <DationFeaturesTab /> : null}
        {state.tab === 'description' ? <DationDescriptionTab /> : null}
        {state.tab === 'photos' ? <DationPhotosTab /> : null}
      </div>
    </>
  )
}

export function DationFormPage() {
  const { id } = useParams()

  return (
    <BuilderDashboardShell title="Dação" fill>
      <DationFormProvider dationId={id}>
        <DationFormFrame>
          <DationFormBody />
          <DationFormFooter />
        </DationFormFrame>
      </DationFormProvider>
    </BuilderDashboardShell>
  )
}
