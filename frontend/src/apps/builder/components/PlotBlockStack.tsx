import { ChevronDownIcon, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { unitStatusLabels, type UnitStatus } from '@/apps/builder/lib/unit-status'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FloorStockRow } from '@/components/FloorStockRow'
import { Input } from '@/components/ui/input'
import { formatListedPrice } from '@/lib/unit-listing'
import { cn } from '@/lib/utils'

export type PlotLotCard = {
  key: string
  code: string
  price: string
  areaM2: string
  status: string
  locked: boolean
}

export type PlotBlockCard = {
  key: string
  name: string
  layout: 'single' | 'double'
  locked: boolean
  lots: PlotLotCard[]
}

const LOT_CARD = 'bg-card ring-1 ring-foreground/10'

function statusStamp(status: string): string | null {
  if (status === 'available' || status === '') {
    return null
  }

  return status in unitStatusLabels ? unitStatusLabels[status as UnitStatus] : status
}

export function PlotBlockStack({
  blocks,
  icon: Icon,
  selectedLotKey,
  onSelectLot,
  onRename,
  onAddLot,
  onRemoveBlock,
}: {
  blocks: PlotBlockCard[]
  icon: LucideIcon
  selectedLotKey: string | null
  onSelectLot: (lotKey: string) => void
  onRename: (blockKey: string, name: string) => void
  onAddLot: (blockKey: string) => void
  onRemoveBlock: (blockKey: string) => void
}) {
  const [openKey, setOpenKey] = useState<string | null>(blocks[0]?.key ?? null)
  const selectedBlockKey = blocks.find((block) => block.lots.some((lot) => lot.key === selectedLotKey))?.key ?? null
  const expandedKey = openKey ?? selectedBlockKey

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">Abra uma quadra para ver os lotes. Selecione um lote para editar.</p>
      {blocks.map((block) => {
        const expanded = expandedKey === block.key
        const count = block.lots.length

        return (
          <FloorStockRow
            key={block.key}
            tone="residential"
            expanded={expanded}
            unitsId={`plot-block-${block.key}`}
            ariaLabel={block.name}
            icon={Icon}
            badgeLabel={block.name}
            unitCountLabel={count === 1 ? '1 lote' : `${count} lotes`}
            summary={<Badge variant="outline">{block.layout === 'single' ? 'Simples' : 'Duas colunas'}</Badge>}
            trailing={
              <span className="flex items-center gap-2">
                <Input
                  aria-label={`Nome da ${block.name}`}
                  value={block.name}
                  className="h-8 w-36 bg-background"
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => onRename(block.key, event.target.value)}
                />
                <button
                  type="button"
                  aria-hidden
                  tabIndex={-1}
                  className="text-muted-foreground"
                  onClick={() => setOpenKey(expanded ? null : block.key)}
                >
                  <ChevronDownIcon className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
                </button>
              </span>
            }
            onToggle={() => setOpenKey(expanded ? null : block.key)}
          >
            {block.lots.length === 0 ? (
              <p className="w-full text-sm text-muted-foreground">Nenhum lote nesta quadra.</p>
            ) : (
              block.lots.map((lot) => {
                const selected = lot.key === selectedLotKey
                const stamp = statusStamp(lot.status)

                return (
                  <button
                    key={lot.key}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Lote ${lot.code}`}
                    className={cn(
                      'flex w-fit min-w-36 flex-col items-start gap-1 rounded-xl px-3 py-3 text-left',
                      LOT_CARD,
                      selected && 'ring-2 ring-primary',
                    )}
                    onClick={() => onSelectLot(lot.key)}
                  >
                    <span className="text-sm font-bold tabular-nums">{lot.code}</span>
                    {stamp ? <span className="text-xs font-semibold tracking-wide uppercase">{stamp}</span> : null}
                    {lot.locked ? <span className="text-xs text-muted-foreground">Bloqueado</span> : null}
                    <span className="text-sm font-bold tabular-nums whitespace-nowrap">{formatListedPrice(lot.price)}</span>
                    {lot.areaM2.trim() !== '' ? (
                      <span className="text-xs text-muted-foreground tabular-nums">{lot.areaM2} m²</span>
                    ) : null}
                  </button>
                )
              })
            )}
            <div className="flex w-full gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => onAddLot(block.key)}>
                Adicionar lote
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={block.locked} onClick={() => onRemoveBlock(block.key)}>
                Remover quadra
              </Button>
            </div>
          </FloorStockRow>
        )
      })}
    </div>
  )
}
