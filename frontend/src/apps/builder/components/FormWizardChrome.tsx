import type { FormEvent, ReactNode } from 'react'
import { ArrowLeftIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BuildingWizardSteps } from '@/apps/builder/components/BuildingWizardSteps'
import { listingSubmitLabel, type ListingStatus } from '@/apps/builder/lib/building-card'
import { WIZARD_LAST_STEP, type WizardStepView } from '@/apps/builder/lib/wizard-steps'
import { Button } from '@/components/ui/button'

type FormWizardChromeProps = {
  currentStep: number
  maxReachable: number
  saving: boolean
  canContinue: boolean
  listingStatus: ListingStatus
  updatingExisting: boolean
  error: string | null
  onSelectStep: (step: number) => void
  onSubmit: (event: FormEvent) => void
  steps?: readonly WizardStepView[]
  children: ReactNode
}

export function FormWizardChrome({
  currentStep,
  maxReachable,
  saving,
  canContinue,
  listingStatus,
  updatingExisting,
  error,
  onSelectStep,
  onSubmit,
  steps,
  children,
}: FormWizardChromeProps) {
  const lastStep = currentStep === WIZARD_LAST_STEP
  const submitLabel = saving
    ? 'Salvando...'
    : lastStep
      ? updatingExisting
        ? 'Atualizar empreendimento'
        : listingSubmitLabel(listingStatus)
      : 'Continuar'

  return (
    <form
      onSubmit={onSubmit}
      className="flex h-full min-h-0 w-full flex-1 flex-col gap-6"
    >
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-1 [scrollbar-gutter:stable]">
        {children}
      </div>
      <div className="flex shrink-0 items-center gap-4 border-t pt-4">
        <div className="min-w-0 flex-1">
          <BuildingWizardSteps
            current={currentStep}
            maxReachable={maxReachable}
            onSelect={onSelectStep}
            steps={steps}
          />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {currentStep === 1 ? (
            <Button variant="outline" nativeButton={false} render={<Link to="/buildings" />}>
              Cancelar
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Voltar"
              onClick={() => onSelectStep(currentStep - 1)}
            >
              <ArrowLeftIcon />
            </Button>
          )}
          <Button type="submit" disabled={saving || !canContinue} aria-label={submitLabel}>
            {submitLabel === 'Atualizar empreendimento' ? 'Atualizar' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}
