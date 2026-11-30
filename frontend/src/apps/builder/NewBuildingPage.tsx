import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BuildingWizardPage } from '@/apps/builder/BuildingWizardPage'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function NewBuildingPage() {
  const [vertical, setVertical] = useState(false)

  if (vertical) {
    return <BuildingWizardPage />
  }

  return (
    <BuilderDashboardShell title="Novo empreendimento">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Edifício</CardTitle>
            <CardDescription>Torres, pavimentos e unidades.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" onClick={() => setVertical(true)}>
              Edifício
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Loteamento</CardTitle>
            <CardDescription>Quadras simples ou duplas, com um lote por item.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              to="/buildings/new/subdivision"
              className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground"
            >
              Loteamento
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Casas com terreno</CardTitle>
            <CardDescription>A casa e o terreno são vendidos juntos.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              to="/buildings/new/houses"
              className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground"
            >
              Casas com terreno
            </Link>
          </CardContent>
        </Card>
      </div>
    </BuilderDashboardShell>
  )
}
