import { useEffect, useState, type FormEvent } from 'react'
import { CopyPlusIcon, LandPlotIcon, LayersIcon, ListChecksIcon } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { BuildingWizardIdentityStep } from '@/apps/builder/components/BuildingWizardIdentityStep'
import {
  emptyIdentityForm,
  type BlockNaming,
  type BuildingIdentityForm,
} from '@/apps/builder/lib/building-identity-form'
import { BuildingWizardMediaStep } from '@/apps/builder/components/BuildingWizardMediaStep'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { DeliveryFields } from '@/apps/builder/components/DeliveryFields'
import { FormWizardChrome } from '@/apps/builder/components/FormWizardChrome'
import { PlotBlockStack } from '@/apps/builder/components/PlotBlockStack'
import { PlotFormReviewStep } from '@/apps/builder/components/PlotFormReviewStep'
import { PlotLandFields } from '@/apps/builder/components/PlotLandFields'
import { listingStatus, listingUpdate, type ListingStatus } from '@/apps/builder/lib/building-card'
import { identityFromBuilding, identityUpdatePayload } from '@/apps/builder/lib/building-form'
import { resumeWizardUiStep, WIZARD_LAST_STEP } from '@/apps/builder/lib/wizard-steps'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  ApiRequestError,
  builderApi,
  type BlockLayout,
  type SubdivisionBlock,
  type SubdivisionStructurePayload,
} from '@/lib/api'

type LotDraft = {
  key: string
  id?: string
  code: string
  areaM2: string
  frontageM: string
  rearM: string
  leftSideM: string
  rightSideM: string
  corner: boolean
  price: string
  status: string
  locked: boolean
}

type BlockDraft = {
  key: string
  id?: string
  name: string
  layout: BlockLayout
  lots: LotDraft[]
}

type WizardLocationState = {
  step?: number
}

const STATUSES = [
  ['available', 'Disponível'],
  ['pre_reserved', 'Pré-reserva'],
  ['reserved', 'Reservado'],
  ['sold', 'Vendido'],
  ['unavailable', 'Indisponível'],
] as const

const subdivisionGuide = {
  icon: LandPlotIcon,
  title: 'Do endereço aos lotes',
  blurb: 'Organize as quadras e os lotes para o corretor vender com clareza.',
  steps: [
    { icon: LayersIcon, title: 'Monte as quadras', text: 'Acrescente as quadras e os lotes.' },
    { icon: CopyPlusIcon, title: 'Ajuste lote a lote', text: 'Área total, testada, fundos, laterais, esquina e preço.' },
    { icon: ListChecksIcon, title: 'Revise antes de publicar', text: 'Confira as quadras e os totais em um só lugar.' },
  ],
}

let draftKey = 0

function nextKey(): string {
  draftKey += 1
  return `subdivision-${draftKey}`
}

function blankLot(code: string): LotDraft {
  return {
    key: nextKey(),
    code,
    areaM2: '',
    frontageM: '',
    rearM: '',
    leftSideM: '',
    rightSideM: '',
    corner: false,
    price: '',
    status: 'available',
    locked: false,
  }
}

function nextLotCode(lots: LotDraft[]): string {
  const numbers = lots.flatMap((lot) => {
    const parsed = Number(lot.code)
    return Number.isInteger(parsed) && parsed > 0 ? [parsed] : []
  })
  const highest = numbers.length > 0 ? Math.max(...numbers) : 0

  return String(highest + 1)
}

function blockName(index: number, naming: BlockNaming): string {
  if (naming === 'numbers') {
    return `Quadra ${String(index + 1).padStart(2, '0')}`
  }

  const letter = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[index]

  return letter ? `Quadra ${letter}` : `Quadra ${index + 1}`
}

function followsBlockPattern(name: string, index: number): boolean {
  const trimmed = name.trim()

  return trimmed === blockName(index, 'letters') || trimmed === blockName(index, 'numbers')
}

function fromApi(block: SubdivisionBlock): BlockDraft {
  return {
    key: block.id,
    id: block.id,
    name: block.name,
    layout: block.layout,
    lots: block.lots.map((lot) => ({
      key: lot.id,
      id: lot.id,
      code: lot.code,
      areaM2: lot.area_m2 ?? '',
      frontageM: lot.frontage_m ?? '',
      rearM: lot.rear_m ?? '',
      leftSideM: lot.left_side_m ?? '',
      rightSideM: lot.right_side_m ?? '',
      corner: lot.corner,
      price: lot.price ?? '',
      status: lot.status,
      locked: lot.locked,
    })),
  }
}

function numberOrNull(value: string): number | null {
  const trimmed = value.trim().replace(',', '.')
  if (trimmed === '') {
    return null
  }

  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    const first = Object.values(error.errors ?? {}).flat()[0]
    return first ?? error.message
  }

  return fallback
}

function buildStructurePayload(blocks: BlockDraft[]): SubdivisionStructurePayload['blocks'] | string {
  const payload: SubdivisionStructurePayload['blocks'] = []

  for (const block of blocks) {
    const lots: SubdivisionStructurePayload['blocks'][number]['lots'] = []

    for (const lot of block.lots) {
      if (lot.code.trim() === '') {
        return 'Cada lote precisa de um número.'
      }

      const area = numberOrNull(lot.areaM2)
      const frontage = numberOrNull(lot.frontageM)
      const rear = numberOrNull(lot.rearM)
      const leftSide = numberOrNull(lot.leftSideM)
      const rightSide = numberOrNull(lot.rightSideM)
      const price = numberOrNull(lot.price)

      if ([area, frontage, rear, leftSide, rightSide, price].some((value) => Number.isNaN(value))) {
        return `O lote ${lot.code} tem um número inválido.`
      }

      lots.push({
        ...(lot.id ? { id: lot.id } : {}),
        code: lot.code.trim(),
        area_m2: area,
        frontage_m: frontage,
        rear_m: rear,
        left_side_m: leftSide,
        right_side_m: rightSide,
        corner: lot.corner,
        price,
        status: lot.status,
      })
    }

    payload.push({
      ...(block.id ? { id: block.id } : {}),
      name: block.name.trim() || 'Quadra',
      layout: block.layout,
      lots,
    })
  }

  return payload
}

export function SubdivisionPage() {
  const { buildingId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const fromState = (location.state as WizardLocationState | null)?.step
  const [form, setForm] = useState<BuildingIdentityForm>(emptyIdentityForm)
  const [deliveryMonth, setDeliveryMonth] = useState('')
  const [readyToMove, setReadyToMove] = useState(false)
  const [blockNaming, setBlockNaming] = useState<BlockNaming>('letters')
  const [clipboard, setClipboard] = useState<Pick<LotDraft, 'areaM2' | 'frontageM' | 'rearM' | 'leftSideM' | 'rightSideM' | 'corner' | 'price'> | null>(null)
  const [blocks, setBlocks] = useState<BlockDraft[]>([])
  const [side, setSide] = useState<{ kind: 'lot' | 'block'; key: string } | null>(null)
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<ListingStatus>('draft')
  const isDraft = status === 'draft'
  const [updatingExisting, setUpdatingExisting] = useState(false)
  const [currentStep, setCurrentStep] = useState(1)
  const [maxReachable, setMaxReachable] = useState(1)
  const [lookingUpCep, setLookingUpCep] = useState(false)
  const [cepHint, setCepHint] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [generateHint, setGenerateHint] = useState<string | null>(null)
  const [loading, setLoading] = useState(Boolean(buildingId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!buildingId) {
      return
    }

    let cancelled = false

    void Promise.all([builderApi.getBuilding(buildingId), builderApi.getSubdivision(buildingId)])
      .then(([building, structure]) => {
        if (cancelled) {
          return
        }

        if (building.form !== 'subdivision') {
          setError('Este empreendimento não é um loteamento.')
          return
        }

        setForm(identityFromBuilding(building))
        setDeliveryMonth(building.delivery_month ?? '')
        setReadyToMove(Boolean(building.delivery_month) && Boolean(building.ready_to_move))
        setBlockNaming(building.block_naming === 'numbers' ? 'numbers' : 'letters')
        setDescription(building.description ?? '')
        setStatus(listingStatus(building))
        setUpdatingExisting(Boolean(building.wizard_completed_at) || building.published)
        setBlocks(structure.blocks.map(fromApi))
        const step = resumeWizardUiStep(building.wizard_step, fromState)
        setCurrentStep(step)
        setMaxReachable(Math.max(step, building.wizard_step ?? 1, 1))
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(errorMessage(caught, 'Não foi possível carregar o loteamento.'))
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [buildingId, fromState])

  function goToStep(step: number) {
    setCurrentStep(step)
    setMaxReachable((current) => Math.max(current, step))
  }

  function chooseBlockNaming(naming: BlockNaming) {
    setBlockNaming(naming)
    setBlocks((current) =>
      current.map((block, index) =>
        followsBlockPattern(block.name, index) ? { ...block, name: blockName(index, naming) } : block,
      ),
    )
  }

  function addBlock() {
    setBlocks((current) => [
      ...current,
      {
        key: nextKey(),
        name: blockName(current.length, blockNaming),
        layout: 'single',
        lots: [blankLot('1')],
      },
    ])
  }

  function addLot(blockKey: string) {
    setBlocks((current) =>
      current.map((block) =>
        block.key === blockKey
          ? { ...block, lots: [...block.lots, blankLot(nextLotCode(block.lots))] }
          : block,
      ),
    )
  }

  function duplicateLot(blockKey: string, lotKey: string) {
    const source = blocks.find((block) => block.key === blockKey)?.lots.find((lot) => lot.key === lotKey)
    if (!source) {
      return
    }

    const key = nextKey()
    setBlocks((current) =>
      current.map((block) => {
        if (block.key !== blockKey) {
          return block
        }

        const origin = block.lots.find((lot) => lot.key === lotKey)
        if (!origin) {
          return block
        }

        return {
          ...block,
          lots: [
            ...block.lots,
            {
              ...origin,
              key,
              id: undefined,
              code: nextLotCode(block.lots),
              status: 'available',
              locked: false,
            },
          ],
        }
      }),
    )
    setSide({ kind: 'lot', key })
  }

  function copyLot(blockKey: string, lotKey: string) {
    const lot = blocks.find((block) => block.key === blockKey)?.lots.find((item) => item.key === lotKey)
    if (!lot) {
      return
    }

    setClipboard({
      areaM2: lot.areaM2,
      frontageM: lot.frontageM,
      rearM: lot.rearM,
      leftSideM: lot.leftSideM,
      rightSideM: lot.rightSideM,
      corner: lot.corner,
      price: lot.price,
    })
  }

  function pasteLot(blockKey: string, lotKey: string) {
    if (!clipboard) {
      return
    }

    const patch = clipboard
    setBlocks((current) =>
      current.map((block) =>
        block.key === blockKey
          ? {
              ...block,
              lots: block.lots.map((lot) => (lot.key === lotKey && !lot.locked ? { ...lot, ...patch } : lot)),
            }
          : block,
      ),
    )
    setSide({ kind: 'lot', key: lotKey })
  }

  function toggleSellable(blockKey: string, lotKey: string) {
    setBlocks((current) =>
      current.map((block) =>
        block.key === blockKey
          ? {
              ...block,
              lots: block.lots.map((lot) =>
                lot.key === lotKey && !lot.locked
                  ? { ...lot, status: lot.status === 'unavailable' ? 'available' : 'unavailable' }
                  : lot,
              ),
            }
          : block,
      ),
    )
    setSide({ kind: 'lot', key: lotKey })
  }

  function updateLot(blockKey: string, lotKey: string, patch: Partial<LotDraft>) {
    setBlocks((current) =>
      current.map((block) =>
        block.key === blockKey
          ? {
              ...block,
              lots: block.lots.map((lot) => (lot.key === lotKey ? { ...lot, ...patch } : lot)),
            }
          : block,
      ),
    )
  }

  function removeLot(blockKey: string, lotKey: string) {
    setBlocks((current) =>
      current.map((block) =>
        block.key === blockKey
          ? { ...block, lots: block.lots.filter((lot) => lot.key !== lotKey || lot.locked) }
          : block,
      ),
    )
  }

  function removeBlock(blockKey: string) {
    setBlocks((current) => current.filter((block) => block.key !== blockKey || block.lots.some((lot) => lot.locked)))
  }

  async function lookupCep() {
    if (form.zip.length !== 8) {
      return
    }

    setLookingUpCep(true)
    setCepHint(null)

    try {
      const address = await builderApi.lookupCep(form.zip)
      setForm((current) => ({
        ...current,
        street: address.street || current.street,
        neighborhood: address.neighborhood || current.neighborhood,
        city: address.city || current.city,
        state: address.state || current.state,
        complement: address.complement || current.complement,
      }))
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) {
        setCepHint('CEP não encontrado. Preencha o endereço manualmente.')
      } else {
        setCepHint('Não foi possível consultar o CEP. Preencha o endereço manualmente.')
      }
    } finally {
      setLookingUpCep(false)
    }
  }

  async function persistIdentity() {
    const payload = {
      ...identityUpdatePayload(form),
      form: 'subdivision' as const,
      block_naming: blockNaming,
      delivery_month: deliveryMonth || null,
      ready_to_move: Boolean(deliveryMonth) && readyToMove,
      published: false,
      wizard_step: 1,
    }
    const saved = buildingId
      ? await builderApi.updateBuilding(buildingId, payload)
      : await builderApi.createBuilding(payload)

    if (!buildingId) {
      navigate(`/buildings/${saved.id}/subdivision`, { replace: true, state: { step: 2 } })
      return
    }

    goToStep(2)
  }

  async function persistStructure() {
    if (!buildingId) {
      return
    }

    const payload = buildStructurePayload(blocks)
    if (typeof payload === 'string') {
      setError(payload)
      return
    }

    const structure = await builderApi.replaceSubdivision(buildingId, { blocks: payload })
    setBlocks(structure.blocks.map(fromApi))
    await builderApi.updateBuilding(buildingId, { wizard_step: 2 })
    goToStep(3)
  }

  function persistReview() {
    goToStep(4)
  }

  async function persistPublish() {
    if (!buildingId) {
      return
    }

    const saved = await builderApi.updateBuilding(buildingId, {
      description: description.trim() || null,
      ...listingUpdate(status),
      wizard_step: WIZARD_LAST_STEP,
    })

    if (saved.published) {
      navigate(`/buildings/${saved.id}`)
      return
    }

    navigate('/buildings')
  }

  async function generateDescription() {
    if (!buildingId) {
      return
    }

    setGenerating(true)
    setGenerateHint(null)

    try {
      const generated = await builderApi.generateBuildingDescription(buildingId)
      setDescription(generated.description)
    } catch {
      setGenerateHint('Não foi possível gerar o descritivo. Preencha manualmente.')
    } finally {
      setGenerating(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)

    try {
      if (currentStep === 1) {
        await persistIdentity()
      } else if (currentStep === 2) {
        await persistStructure()
      } else if (currentStep === 3) {
        persistReview()
      } else {
        await persistPublish()
      }
    } catch (caught) {
      setError(errorMessage(caught, 'Não foi possível salvar o loteamento.'))
    } finally {
      setSaving(false)
    }
  }

  const priceModeLocked = blocks.some((block) => block.lots.some((lot) => lot.price.trim() !== ''))
  const selectedLotKey = side?.kind === 'lot' ? side.key : null
  const selected = blocks
    .flatMap((block) => block.lots.map((lot) => ({ block, lot })))
    .find((item) => item.lot.key === selectedLotKey) ?? null
  const selectedBlock = selected?.block
    ?? blocks.find((block) => block.key === (side?.kind === 'block' ? side.key : null))
    ?? null

  const sideStillValid =
    (side?.kind === 'lot' && blocks.some((block) => block.lots.some((lot) => lot.key === side.key)))
    || (side?.kind === 'block' && blocks.some((block) => block.key === side.key))

  if (!sideStillValid) {
    const first = blocks[0]
    const nextSide = !first
      ? null
      : first.lots[0]
        ? { kind: 'lot' as const, key: first.lots[0].key }
        : { kind: 'block' as const, key: first.key }

    if (side?.kind !== nextSide?.kind || side?.key !== nextSide?.key) {
      setSide(nextSide)
    }
  }
  const canContinue =
    currentStep === 1
      ? form.name.trim() !== ''
      : currentStep === 2
        ? blocks.length > 0
        : Boolean(buildingId)
  const place = [form.neighborhood, form.city, form.state].filter(Boolean).join(' · ')
  const name = form.name.trim()

  return (
    <BuilderDashboardShell
      fill
      title={updatingExisting ? `Editar ${name || 'loteamento'}` : buildingId ? 'Continuar cadastro' : 'Loteamento'}
      detail={
        <>
          {name && !updatingExisting ? <span className="truncate text-base font-medium">{name}</span> : null}
          {!updatingExisting && isDraft ? <Badge variant="secondary">Rascunho</Badge> : null}
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando loteamento...</p>
      ) : (
        <FormWizardChrome
          currentStep={currentStep}
          maxReachable={maxReachable}
          saving={saving}
          canContinue={canContinue}
          listingStatus={status}
          updatingExisting={updatingExisting}
          error={error}
          onSelectStep={(step) => {
            if (step <= maxReachable) {
              setCurrentStep(step)
            }
          }}
          onSubmit={(event) => void submit(event)}
        >
          {currentStep === 1 ? (
            <>
              <BuildingWizardIdentityStep
                form={form}
                onChange={setForm}
                onLookupCep={() => void lookupCep()}
                lookingUpCep={lookingUpCep}
                cepHint={cepHint}
                priceModeLocked={priceModeLocked}
                heading="Comece pelo loteamento"
                subheading="Informe os dados de identificação e o endereço. Depois, organize as quadras."
                priceLegend="Valor dos lotes"
                guide={subdivisionGuide}
                blockNaming={{ value: blockNaming, onChange: chooseBlockNaming }}
              />
              <DeliveryFields
                idPrefix="subdivision"
                month={deliveryMonth}
                ready={readyToMove}
                onMonthChange={setDeliveryMonth}
                onReadyChange={setReadyToMove}
              />
            </>
          ) : null}

          {currentStep === 2 ? (
            <div className="flex flex-col gap-5">
              <div>
                <h2 className="text-base font-semibold">Estrutura</h2>
                <p className="text-sm text-muted-foreground">Monte as quadras e os lotes do empreendimento.</p>
              </div>
              <PlotBlockStack
                icon={LandPlotIcon}
                selectedLotKey={selectedLotKey}
                selectedBlockKey={selectedBlock?.key ?? null}
                blocks={blocks.map((block) => ({
                  key: block.key,
                  name: block.name,
                  locked: block.lots.some((lot) => lot.locked),
                  lots: block.lots.map((lot) => ({
                    key: lot.key,
                    code: lot.code,
                    price: lot.price,
                    areaM2: lot.areaM2,
                    status: lot.status,
                    locked: lot.locked,
                  })),
                }))}
                canPaste={clipboard !== null}
                onSelectLot={(lotKey) => setSide({ kind: 'lot', key: lotKey })}
                onSelectBlock={(blockKey) => setSide({ kind: 'block', key: blockKey })}
                onAddBlock={addBlock}
                onAddLot={addLot}
                onRemoveBlock={removeBlock}
                onDuplicateLot={duplicateLot}
                onCopyLot={copyLot}
                onPasteLot={pasteLot}
                onToggleSellable={toggleSellable}
                onRemoveLot={removeLot}
                detail={selected ? (
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>Lote {selected.lot.code}</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor={`${selected.lot.key}-code`}>Número do lote</FieldLabel>
                      <Input
                        id={`${selected.lot.key}-code`}
                        value={selected.lot.code}
                        disabled={selected.lot.locked}
                        onChange={(event) => updateLot(selected.block.key, selected.lot.key, { code: event.target.value })}
                      />
                    </Field>
                    <PlotLandFields
                      lotKey={selected.lot.key}
                      lot={selected.lot}
                      disabled={selected.lot.locked}
                      onChange={(patch) => updateLot(selected.block.key, selected.lot.key, patch)}
                    />
                    <Field>
                      <FieldLabel htmlFor={`${selected.lot.key}-price`}>Preço</FieldLabel>
                      <Input
                        id={`${selected.lot.key}-price`}
                        value={selected.lot.price}
                        disabled={selected.lot.locked}
                        onChange={(event) => updateLot(selected.block.key, selected.lot.key, { price: event.target.value })}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${selected.lot.key}-status`}>Situação</FieldLabel>
                      <select
                        id={`${selected.lot.key}-status`}
                        className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                        value={selected.lot.status}
                        disabled={selected.lot.locked}
                        onChange={(event) => updateLot(selected.block.key, selected.lot.key, { status: event.target.value })}
                      >
                        {STATUSES.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selected.lot.corner}
                        disabled={selected.lot.locked}
                        onChange={(event) => updateLot(selected.block.key, selected.lot.key, { corner: event.target.checked })}
                      />
                      Esquina
                    </label>
                    <div className="flex gap-2 sm:col-span-2">
                      <Button type="button" variant="outline" onClick={() => duplicateLot(selected.block.key, selected.lot.key)}>
                        Duplicar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={selected.lot.locked}
                        onClick={() => removeLot(selected.block.key, selected.lot.key)}
                      >
                        Remover lote
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : selectedBlock ? (
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>{selectedBlock.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <Field>
                      <FieldLabel htmlFor={`${selectedBlock.key}-name`}>Nome da quadra</FieldLabel>
                      <Input
                        id={`${selectedBlock.key}-name`}
                        value={selectedBlock.name}
                        onChange={(event) =>
                          setBlocks((current) =>
                            current.map((item) =>
                              item.key === selectedBlock.key ? { ...item, name: event.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={() => addLot(selectedBlock.key)}>
                        Adicionar lote
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={selectedBlock.lots.some((lot) => lot.locked)}
                        onClick={() => removeBlock(selectedBlock.key)}
                      >
                        Remover quadra
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>Lote</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">Selecione uma quadra ou um lote.</p>
                  </CardContent>
                </Card>
              )}
              />
            </div>
          ) : null}

          {currentStep === 3 ? (
            <PlotFormReviewStep
              kind="subdivision"
              name={name}
              place={place}
              priceMode={form.priceMode}
              blocks={blocks}
              onEditIdentity={() => goToStep(1)}
              onEditStructure={() => goToStep(2)}
            />
          ) : null}

          {currentStep === 4 && buildingId ? (
            <div className="flex flex-col gap-6">
              <div>
                <h2 className="text-base font-semibold">Fotos e descritivo</h2>
                <p className="text-sm text-muted-foreground">
                  Envie as fotos e escreva o descritivo. Dá para publicar sem esses itens.
                </p>
              </div>
              <BuildingWizardMediaStep
                buildingId={buildingId}
                description={description}
                status={status}
                generating={generating}
                generateHint={generateHint}
                onDescriptionChange={setDescription}
                onStatusChange={setStatus}
                onGenerate={() => void generateDescription()}
              />
            </div>
          ) : null}
        </FormWizardChrome>
      )}
    </BuilderDashboardShell>
  )
}
