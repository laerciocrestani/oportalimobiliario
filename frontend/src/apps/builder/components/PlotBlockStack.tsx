import { type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { unitStatusLabels, type UnitStatus } from '@/apps/builder/lib/unit-status'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FloorStockRow } from '@/components/FloorStockRow'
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
  selectedBlockKey,
  detail,
  onSelectLot,
  onSelectBlock,
  onAddLot,
  onRemoveBlock,
}: {
  blocks: PlotBlockCard[]
  icon: LucideIcon
  selectedLotKey: string | null
  selectedBlockKey: string | null
  detail: ReactNode
  onSelectLot: (lotKey: string) => void
  onSelectBlock: (blockKey: string) => void
  onAddLot: (blockKey: string) => void
  onRemoveBlock: (blockKey: string) => void
}) {
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(() => new Set())
  const seen = useRef(new Set<string>())
  const signature = blocks.map((block) => block.key).join('\0')

  useEffect(() => {
    const alive = signature === '' ? [] : signature.split('\0')
    const fresh = alive.filter((key) => !seen.current.has(key))
    if (fresh.length === 0) {
      return
    }

    fresh.forEach((key) => seen.current.add(key))
    setOpenKeys((current) => {
      const next = new Set([...current].filter((key) => alive.includes(key)))
      if (next.size === 0) {
        next.add(fresh[0])
      } else {
        fresh.forEach((key) => next.add(key))
      }
      return next
    })
  }, [signature])

  function toggle(blockKey: string) {
    setOpenKeys((current) => {
      const next = new Set(current)
      if (next.has(blockKey)) {
        next.delete(blockKey)
      } else {
        next.add(blockKey)
      }
      return next
    })
  }

  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.85fr)]">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Clique na quadra para abrir ou fechar. Clique em um lote para editar à direita.
        </p>
        {blocks.map((block) => {
          const expanded = openKeys.has(block.key)
          const count = block.lots.length

          return (
            <FloorStockRow
              key={block.key}
              tone="residential"
              selected={selectedBlockKey === block.key}
              expanded={expanded}
              unitsId={`plot-block-${block.key}`}
              ariaLabel={block.name}
              icon={Icon}
              badgeLabel={block.name}
              unitCountLabel={count === 1 ? '1 lote' : `${count} lotes`}
              summary={<Badge variant="outline">{block.layout === 'single' ? 'Simples' : 'Duas colunas'}</Badge>}
              onToggle={() => {
                const willOpen = !expanded
                toggle(block.key)
                if (willOpen || selectedBlockKey === block.key) {
                  onSelectBlock(block.key)
                }
              }}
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
      <div className="md:sticky md:top-4">{detail}</div>
    </div>
  )
}
