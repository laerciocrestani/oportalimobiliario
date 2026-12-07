import { createContext, use, type FormEvent } from 'react'
import type { BuildingIdentityForm } from '@/apps/builder/components/BuildingWizardIdentityStep'
import type { BuildingDefaultsForm } from '@/apps/builder/lib/unit-spec'
import type { MirrorDraft, SkeletonInput, StackTower, StackUnit } from '@/apps/builder/lib/floor-stack'
import type { ListingStatus } from '@/apps/builder/lib/building-card'

export type WizardState = {
  buildingId?: string
  form: BuildingIdentityForm
  stackTowers: StackTower[]
  skeleton: SkeletonInput
  selectedTowerIndex: number
  selectedFloor: number | null
  mirror: MirrorDraft
  description: string
  defaults: BuildingDefaultsForm
  isDraft: boolean
  listingStatus: ListingStatus
  updatingExisting: boolean
  generatingDescription: boolean
  generateHint: string | null
  currentStep: number
  maxReachable: number
  loading: boolean
  saving: boolean
  lookingUpCep: boolean
  cepHint: string | null
  error: string | null
}

export type WizardActions = {
  setForm: (form: BuildingIdentityForm) => void
  setSkeleton: (patch: Partial<SkeletonInput>) => void
  generateSkeleton: () => void
  startEntranceHall: () => void
  updateStackUnit: (unitKey: string, patch: Partial<StackUnit>) => void
  updateSelectedTower: (tower: StackTower) => void
  addTower: (input: { name: string; sourceKey?: string | null }) => void
  removeSelectedTower: () => void
  setMirror: (patch: Partial<MirrorDraft>) => void
  cloneMirror: () => void
  setSelectedTowerIndex: (index: number) => void
  setSelectedFloor: (floor: number | null) => void
  setDescription: (value: string) => void
  setDefaults: (defaults: BuildingDefaultsForm) => void
  setIsDraft: (value: boolean) => void
  setListingStatus: (status: ListingStatus) => void
  setCurrentStep: (step: number) => void
  lookupCep: () => Promise<void>
  generateDescription: () => Promise<void>
  persistStep: (step: number) => Promise<void>
  submit: (event: FormEvent) => Promise<void>
}

export type WizardMeta = {
  canContinue: boolean
}

export type BuildingWizardContextValue = {
  state: WizardState
  actions: WizardActions
  meta: WizardMeta
}

export const BuildingWizardContext = createContext<BuildingWizardContextValue | null>(null)

export function useBuildingWizard() {
  const value = use(BuildingWizardContext)

  if (!value) {
    throw new Error('useBuildingWizard must be used within BuildingWizard.Provider')
  }

  return value
}
