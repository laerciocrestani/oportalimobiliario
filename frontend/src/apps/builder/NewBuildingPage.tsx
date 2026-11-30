import { useState, type ComponentType, type SVGProps } from 'react'
import { Link } from 'react-router-dom'
import { Building2Icon, HomeIcon, LandPlotIcon } from 'lucide-react'
import { BuildingWizardPage } from '@/apps/builder/BuildingWizardPage'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { cn } from '@/lib/utils'

type FormIcon = ComponentType<SVGProps<SVGSVGElement>>

type FormChoice = {
  title: string
  description: string
  icon: FormIcon
  action: 'vertical' | { to: string }
}

const choices: FormChoice[] = [
  {
    title: 'Edifício',
    description: 'Torres, pavimentos e unidades.',
    icon: Building2Icon,
    action: 'vertical',
  },
  {
    title: 'Loteamento',
    description: 'Quadras simples ou duplas, com um lote por item.',
    icon: LandPlotIcon,
    action: { to: '/buildings/new/subdivision' },
  },
  {
    title: 'Casas com terreno',
    description: 'A casa e o terreno são vendidos juntos.',
    icon: HomeIcon,
    action: { to: '/buildings/new/houses' },
  },
]

export function NewBuildingPage() {
  const [vertical, setVertical] = useState(false)

  if (vertical) {
    return <BuildingWizardPage />
  }

  return (
    <BuilderDashboardShell title="Novo empreendimento">
      <div className="grid gap-4 md:grid-cols-3">
        {choices.map((choice) => {
          const Icon = choice.icon

          return (
            <Empty
              key={choice.title}
              className="h-full border bg-card transition-colors hover:bg-muted/40"
            >
              <EmptyHeader>
                <EmptyMedia variant="icon" className="size-12 rounded-xl [&_svg:not([class*='size-'])]:size-6">
                  <Icon aria-hidden />
                </EmptyMedia>
                <EmptyTitle className="text-base">{choice.title}</EmptyTitle>
                <EmptyDescription>{choice.description}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {choice.action === 'vertical' ? (
                  <Button type="button" onClick={() => setVertical(true)}>
                    {choice.title}
                  </Button>
                ) : (
                  <Link to={choice.action.to} className={cn(buttonVariants())}>
                    {choice.title}
                  </Link>
                )}
              </EmptyContent>
            </Empty>
          )
        })}
      </div>
    </BuilderDashboardShell>
  )
}
