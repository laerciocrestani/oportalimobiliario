import { createContext, use } from 'react'
import type { InccQuote } from '@/apps/builder/lib/incc-price'
import type { MirrorDraft, SkeletonInput, StackCategory, StackFloor, StackTower, StackUnit } from '@/apps/builder/lib/floor-stack'

export type StructureEditorState = {
  towers: StackTower[]
  selectedTowerIndex: number
  selectedFloorNumber: number | null
  skeleton: SkeletonInput
  mirror: MirrorDraft
}

export type StructureEditorActions = {
  setSkeleton: (patch: Partial<SkeletonInput>) => void
  generateSkeleton: () => void
  selectTower: (index: number) => void
  selectFloor: (number: number) => void
  updateUnit: (unitKey: string, patch: Partial<StackUnit>) => void
  updateTower: (tower: StackTower) => void
  setMirror: (patch: Partial<MirrorDraft>) => void
  cloneMirror: () => void
}

export type StructureEditorMeta = {
  selectedTower: StackTower | null
  selectedFloor: StackFloor | null
  priceMode?: 'incc' | 'fixed'
  inccIndices?: readonly InccQuote[]
  singleTower?: boolean
  category?: StackCategory
}

export type StructureEditorContextValue = {
  state: StructureEditorState
  actions: StructureEditorActions
  meta: StructureEditorMeta
}

export const StructureEditorContext = createContext<StructureEditorContextValue | null>(null)

export function useStructureEditor() {
  const value = use(StructureEditorContext)

  if (!value) {
    throw new Error('useStructureEditor must be used within StructureEditor.Provider')
  }

  return value
}
