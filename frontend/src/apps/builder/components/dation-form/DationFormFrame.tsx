import type { ReactNode } from 'react'
import { useDationForm } from '@/apps/builder/components/dation-form/DationFormProvider'

export function DationFormFrame({ children }: { children: ReactNode }) {
  const { actions } = useDationForm()

  return (
    <form onSubmit={actions.save} className="flex h-full min-h-0 w-full flex-1 flex-col gap-6">
      {children}
    </form>
  )
}
