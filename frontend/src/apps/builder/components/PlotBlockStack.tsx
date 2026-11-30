import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BanIcon,
  CheckIcon,
  ClipboardCopyIcon,
  ClipboardPasteIcon,
  Columns2Icon,
  CopyPlusIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  EyeOffIcon,
  ListFilterIcon,
  PlusIcon,
  Rows3Icon,
  Trash2Icon,
  type LucideIcon,
} from 'lucide-react'
import { ConfirmRemovalDialog } from '@/apps/builder/components/ConfirmRemovalDialog'
import { unitStatusLabels, type UnitStatus } from '@/apps/builder/lib/unit-status'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { FloorStockRow } from '@/components/FloorStockRow'
import { UnitCardSpecs } from '@/components/UnitCardSpecs'
import { formatListedPrice } from '@/lib/unit-listing'
import { cn } from '@/lib/utils'

export type PlotLotCard = {
  key: string
  code: string
  price: string
  areaM2: string
  status: string
  locked: boolean
  bedrooms?: string
  bathrooms?: string
}

export type PlotBlockCard = {
  key: string
  name: string
  layout: 'single' | 'double'
  locked: boolean
  lots: PlotLotCard[]
}

type BlockLayout = PlotBlockCard['layout']

const LOT_CARD = 'bg-card ring-1 ring-foreground/10'
const LOT_CARD_SELECTED =
  'bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] hover:bg-[oklch(from_var(--primary)_0.9_calc(c*0.45)_h)] data-[state=selected]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] dark:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] dark:hover:bg-[oklch(from_var(--primary)_0.35_calc(c*0.45)_h)] dark:data-[state=selected]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] ring-1 ring-primary/40'
const NOT_SELLABLE_SURFACE = 'bg-muted text-muted-foreground'

type BlockFilter = 'all' | 'single' | 'double'

const FILTERS: { value: BlockFilter; label: string }[] = [
  { value: 'all', label: 'Todas as quadras' },
  { value: 'single', label: 'Simples' },
  { value: 'double', label: 'Duas colunas' },
]

function lotCountLabel(lots: PlotLotCard[]): string {
  const total = lots.length
  const sellable = lots.filter((lot) => lot.status !== 'unavailable').length
  const noun = total === 1 ? 'lote' : 'lotes'

  if (sellable === total) {
    return `${total} ${noun}`
  }

  return `${total}/${sellable} ${noun}`
}

function statusStamp(status: string): string | null {
  if (status === 'available' || status === '') {
    return null
  }

  return status in unitStatusLabels ? unitStatusLabels[status as UnitStatus] : status
}

export function PlotAddBlockMenu({
  allOpen,
  onToggleLots,
  onAdd,
}: {
  allOpen: boolean
  onToggleLots: (open: boolean) => void
  onAdd: (layout: BlockLayout) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="outline" size="icon" aria-label="Adicionar" />}>
        <PlusIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          {allOpen ? (
            <DropdownMenuItem onClick={() => onToggleLots(false)}>
              <EyeOffIcon />
              Esconder lotes
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => onToggleLots(true)}>
              <EyeIcon />
              Mostrar lotes
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onAdd('single')}>
            <Rows3Icon />
            Adicionar quadra simples
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onAdd('double')}>
            <Columns2Icon />
            Adicionar quadra dupla
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function PlotBlockStack({
  blocks,
  icon: Icon,
  selectedLotKey,
  selectedBlockKey,
  detail,
  canPaste,
  onSelectLot,
  onSelectBlock,
  onAddBlock,
  onAddLot,
  onRemoveBlock,
  onDuplicateLot,
  onCopyLot,
  onPasteLot,
  onToggleSellable,
  onRemoveLot,
}: {
  blocks: PlotBlockCard[]
  icon: LucideIcon
  selectedLotKey: string | null
  selectedBlockKey: string | null
  detail: ReactNode
  canPaste: boolean
  onSelectLot: (lotKey: string) => void
  onSelectBlock: (blockKey: string) => void
  onAddBlock: (layout: BlockLayout) => void
  onAddLot: (blockKey: string) => void
  onRemoveBlock: (blockKey: string) => void
  onDuplicateLot: (blockKey: string, lotKey: string) => void
  onCopyLot: (blockKey: string, lotKey: string) => void
  onPasteLot: (blockKey: string, lotKey: string) => void
  onToggleSellable: (blockKey: string, lotKey: string) => void
  onRemoveLot: (blockKey: string, lotKey: string) => void
}) {
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(() => new Set())
  const [filter, setFilter] = useState<BlockFilter>('all')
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

  const visible = filter === 'all' ? blocks : blocks.filter((block) => block.layout === filter)
  const allVisibleOpen = visible.length > 0 && visible.every((block) => openKeys.has(block.key))

  function setVisibleOpen(open: boolean) {
    setOpenKeys((current) => {
      const next = new Set(current)
      for (const block of visible) {
        if (open) {
          next.add(block.key)
        } else {
          next.delete(block.key)
        }
      }
      return next
    })
  }

  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.85fr)]">
      <Card size="sm">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <PlotAddBlockMenu allOpen={allVisibleOpen} onToggleLots={setVisibleOpen} onAdd={onAddBlock} />
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button type="button" variant="outline" />}>
                <ListFilterIcon data-icon="inline-start" />
                Filtros
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Modelo da quadra</DropdownMenuLabel>
                  {FILTERS.map((item) => (
                    <DropdownMenuItem key={item.value} onClick={() => setFilter(item.value)}>
                      {item.label}
                      {filter === item.value ? <CheckIcon className="ml-auto" /> : null}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-1">
        {visible.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">Nenhuma quadra nesse filtro.</p>
        ) : visible.map((block) => {
          const expanded = openKeys.has(block.key)

          return (
            <ContextMenu key={block.key}>
              <ContextMenuTrigger className="block w-full">
                <FloorStockRow
                  tone="residential"
                  selected={selectedBlockKey === block.key}
                  expanded={expanded}
                  unitsId={`plot-block-${block.key}`}
                  ariaLabel={block.name}
                  icon={Icon}
                  badgeLabel={block.name}
                  unitCountLabel={lotCountLabel(block.lots)}
                  summary={<Badge variant="outline">{block.layout === 'single' ? 'Simples' : 'Duas colunas'}</Badge>}
                  trailing={<BlockMenu block={block} onAddLot={onAddLot} onRemoveBlock={onRemoveBlock} />}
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
                    block.lots.map((lot) => (
                      <LotCard
                        key={lot.key}
                        lot={lot}
                        selected={lot.key === selectedLotKey}
                        canPaste={canPaste}
                        onSelect={() => onSelectLot(lot.key)}
                        onDuplicate={() => onDuplicateLot(block.key, lot.key)}
                        onCopy={() => onCopyLot(block.key, lot.key)}
                        onPaste={() => onPasteLot(block.key, lot.key)}
                        onToggleSellable={() => onToggleSellable(block.key, lot.key)}
                        onRemove={() => onRemoveLot(block.key, lot.key)}
                      />
                    ))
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
              </ContextMenuTrigger>
              <ContextMenuContent className="w-56">
                <ContextMenuGroup>
                  <ContextMenuItem onClick={() => onAddLot(block.key)}>
                    <PlusIcon />
                    Adicionar lote
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem variant="destructive" disabled={block.locked} onClick={() => onRemoveBlock(block.key)}>
                    <Trash2Icon />
                    Remover quadra
                  </ContextMenuItem>
                </ContextMenuGroup>
              </ContextMenuContent>
            </ContextMenu>
          )
        })}
        </CardContent>
      </Card>
      <div className="md:sticky md:top-4">{detail}</div>
    </div>
  )
}

function BlockMenu({
  block,
  onAddLot,
  onRemoveBlock,
}: {
  block: PlotBlockCard
  onAddLot: (blockKey: string) => void
  onRemoveBlock: (blockKey: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button type="button" variant="ghost" size="icon-sm" aria-label={`Ações da quadra ${block.name}`} />}
      >
        <EllipsisVerticalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onAddLot(block.key)}>
            <PlusIcon />
            Adicionar lote
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" disabled={block.locked} onClick={() => onRemoveBlock(block.key)}>
            <Trash2Icon />
            Remover quadra
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function LotCard({
  lot,
  selected,
  canPaste,
  onSelect,
  onDuplicate,
  onCopy,
  onPaste,
  onToggleSellable,
  onRemove,
}: {
  lot: PlotLotCard
  selected: boolean
  canPaste: boolean
  onSelect: () => void
  onDuplicate: () => void
  onCopy: () => void
  onPaste: () => void
  onToggleSellable: () => void
  onRemove: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const blocked = lot.status === 'unavailable'
  const stamp = blocked ? null : statusStamp(lot.status)
  const sellableLabel = blocked ? 'Marcar como vendável' : 'Marcar como não vendável'

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger
          className="block w-fit"
          render={
            <div
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`Lote ${lot.code}`}
              data-not-sellable={blocked ? 'true' : undefined}
              data-state={selected ? 'selected' : undefined}
              className={cn(
                'flex w-fit min-w-36 flex-col items-start gap-0.5 rounded-xl px-2.5 py-2 text-left text-xs',
                selected && LOT_CARD_SELECTED,
                !selected && blocked && cn(NOT_SELLABLE_SURFACE, 'hover:bg-muted'),
                !selected && !blocked && LOT_CARD,
              )}
              onClick={onSelect}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelect()
                }
              }}
            />
          }
        >
          <span className="flex w-full items-start justify-between gap-2">
            <span className="font-semibold tabular-nums">{lot.code}</span>
            <span onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button type="button" variant="ghost" size="icon-xs" aria-label={`Ações do lote ${lot.code}`} />}
                >
                  <EllipsisVerticalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <LotMenuItems
                    Item={DropdownMenuItem}
                    Separator={DropdownMenuSeparator}
                    locked={lot.locked}
                    canPaste={canPaste}
                    sellableLabel={sellableLabel}
                    onDuplicate={onDuplicate}
                    onCopy={onCopy}
                    onPaste={onPaste}
                    onToggleSellable={onToggleSellable}
                    onRemove={() => setConfirming(true)}
                  />
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          </span>
          {blocked ? <Badge variant="outline">Não vendável</Badge> : null}
          {stamp ? <span className="text-xs font-semibold tracking-wide uppercase">{stamp}</span> : null}
          {lot.locked ? <span className="text-xs text-muted-foreground">Bloqueado</span> : null}
          <span className="text-xs font-semibold tabular-nums whitespace-nowrap">{formatListedPrice(lot.price)}</span>
          <UnitCardSpecs areaM2={lot.areaM2} bedrooms={lot.bedrooms} bathrooms={lot.bathrooms} />
        </ContextMenuTrigger>
        <ContextMenuContent className="w-72">
          <LotMenuItems
            Item={ContextMenuItem}
            Separator={ContextMenuSeparator}
            locked={lot.locked}
            canPaste={canPaste}
            sellableLabel={sellableLabel}
            onDuplicate={onDuplicate}
            onCopy={onCopy}
            onPaste={onPaste}
            onToggleSellable={onToggleSellable}
            onRemove={() => setConfirming(true)}
          />
        </ContextMenuContent>
      </ContextMenu>
      <ConfirmRemovalDialog
        open={confirming}
        title={`Remover lote ${lot.code}?`}
        description={`O lote ${lot.code} sai desta quadra.`}
        onOpenChange={setConfirming}
        onConfirm={onRemove}
      />
    </>
  )
}

function LotMenuItems({
  Item,
  Separator,
  locked,
  canPaste,
  sellableLabel,
  onDuplicate,
  onCopy,
  onPaste,
  onToggleSellable,
  onRemove,
}: {
  Item: typeof DropdownMenuItem
  Separator: typeof DropdownMenuSeparator
  locked: boolean
  canPaste: boolean
  sellableLabel: string
  onDuplicate: () => void
  onCopy: () => void
  onPaste: () => void
  onToggleSellable: () => void
  onRemove: () => void
}) {
  return (
    <>
      <Item onClick={onDuplicate}>
        <CopyPlusIcon />
        Duplicar lote
      </Item>
      <Item onClick={onCopy}>
        <ClipboardCopyIcon />
        Copiar características do lote
      </Item>
      <Item disabled={!canPaste || locked} onClick={onPaste}>
        <ClipboardPasteIcon />
        Colar características
      </Item>
      <Separator />
      <Item disabled={locked} onClick={onToggleSellable}>
        <BanIcon />
        {sellableLabel}
      </Item>
      <Separator />
      <Item variant="destructive" disabled={locked} onClick={onRemove}>
        <Trash2Icon />
        Remover lote
      </Item>
    </>
  )
}
