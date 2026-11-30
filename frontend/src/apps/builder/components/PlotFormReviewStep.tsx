import { HomeIcon, LandPlotIcon, LayersIcon, ListChecksIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

export type PlotReviewBlock = {
  name: string
  layout: 'single' | 'double'
  lots: Array<{ code: string; price: string; locked: boolean }>
}

type PlotFormReviewStepProps = {
  kind: 'subdivision' | 'house_and_lot'
  name: string
  place: string
  priceMode: 'incc' | 'fixed'
  blocks: PlotReviewBlock[]
  onEditIdentity: () => void
  onEditStructure: () => void
}

export function PlotFormReviewStep({
  kind,
  name,
  place,
  priceMode,
  blocks,
  onEditIdentity,
  onEditStructure,
}: PlotFormReviewStepProps) {
  const lotCount = blocks.reduce((total, block) => total + block.lots.length, 0)
  const lockedCount = blocks.reduce(
    (total, block) => total + block.lots.filter((lot) => lot.locked).length,
    0,
  )
  const pricedCount = blocks.reduce(
    (total, block) => total + block.lots.filter((lot) => lot.price.trim() !== '').length,
    0,
  )
  const KindIcon = kind === 'subdivision' ? LandPlotIcon : HomeIcon

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Revisão estrutural</h2>
          <p className="text-sm text-muted-foreground">Confira a estrutura antes de concluir</p>
          <p className="text-sm text-muted-foreground">
            {name || 'Empreendimento'} · {blocks.length} {blocks.length === 1 ? 'quadra' : 'quadras'}
            {place ? ` · ${place}` : ''}
            {priceMode === 'fixed' ? ' · Valor fixo' : ' · INCC'}
          </p>
        </div>
        <p className="text-xs text-emerald-700">
          {pricedCount < lotCount
            ? `${lotCount - pricedCount} lote(s) sem preço informado.`
            : 'Todos os lotes com preço informado'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card size="sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Quadras</CardTitle>
            <LayersIcon className="text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{blocks.length}</p>
            <p className="text-xs text-muted-foreground">simples e duplas</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Lotes</CardTitle>
            <KindIcon className="text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{lotCount}</p>
            <p className="text-xs text-muted-foreground">itens à venda</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Com preço</CardTitle>
            <ListChecksIcon className="text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{pricedCount}</p>
            <p className="text-xs text-muted-foreground">de {lotCount}</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Travados</CardTitle>
            <Badge variant="secondary">{lockedCount}</Badge>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{lockedCount}</p>
            <p className="text-xs text-muted-foreground">reserva ou venda</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>Quadras e lotes</CardTitle>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onEditIdentity}>
              Editar dados básicos
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onEditStructure}>
              Editar estrutura
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {blocks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma quadra cadastrada ainda.</p>
          ) : (
            blocks.map((block) => (
              <div key={block.name} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">{block.name}</p>
                  <Badge variant="secondary">{block.layout === 'single' ? 'Simples' : 'Duas colunas'}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {block.lots.length} {block.lots.length === 1 ? 'lote' : 'lotes'}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {block.lots.map((lot) => lot.code).join(', ') || 'Sem lotes'}
                </p>
                <Separator />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
