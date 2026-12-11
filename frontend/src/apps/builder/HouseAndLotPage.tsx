import { useEffect, useState, type FormEvent } from 'react'
import { CopyPlusIcon, HomeIcon, LayersIcon, ListChecksIcon } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { BlockNamingFields, BuildingWizardIdentityStep } from '@/apps/builder/components/BuildingWizardIdentityStep'
import {
  emptyIdentityForm,
  type BlockNaming,
  type BuildingIdentityForm,
} from '@/apps/builder/lib/building-identity-form'
import { BuildingWizardMediaStep } from '@/apps/builder/components/BuildingWizardMediaStep'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { DeliveryFields } from '@/apps/builder/components/DeliveryFields'
import { FormWizardChrome } from '@/apps/builder/components/FormWizardChrome'
import { HouseSheetFields } from '@/apps/builder/components/HouseSheetFields'
import { PlotBlockStack } from '@/apps/builder/components/PlotBlockStack'
import { PlotFormReviewStep } from '@/apps/builder/components/PlotFormReviewStep'
import { PlotLandFields } from '@/apps/builder/components/PlotLandFields'
import { buildingEditorPath, listingStatus, listingUpdate, type ListingStatus } from '@/apps/builder/lib/building-card'
import { identityFromBuilding, identityUpdatePayload } from '@/apps/builder/lib/building-form'
import { emptyHouseSheet, houseSheetFromApi, houseSheetPayload, type HouseSheetDraft } from '@/apps/builder/lib/house-sheet'
import { resumeWizardUiStep, WIZARD_LAST_STEP, type WizardStepView } from '@/apps/builder/lib/wizard-steps'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  ApiRequestError,
  builderApi,
  type HouseAndLotBlock,
  type HouseAndLotStructure,
  type HouseAndLotStructurePayload,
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
  house: HouseSheetDraft
}

type BlockDraft = {
  key: string
  id?: string
  name: string
  lots: LotDraft[]
}

type RowKind = 'townhouse' | 'semi_detached'

type RowScreen = {
  kind: RowKind
  form: RowKind
  segment: 'townhouses' | 'houses'
  title: string
  noun: string
  heading: string
  loadError: string
  saveError: string
  load: (id: string) => Promise<HouseAndLotStructure>
  save: (id: string, data: HouseAndLotStructurePayload) => Promise<HouseAndLotStructure>
}

const rowScreens: Record<RowKind, RowScreen> = {
  townhouse: {
    kind: 'townhouse',
    form: 'townhouse',
    segment: 'townhouses',
    title: 'Sobrados',
    noun: 'sobrados',
    heading: 'Comece pelos sobrados',
    loadError: 'Não foi possível carregar os sobrados.',
    saveError: 'Não foi possível salvar os sobrados.',
    load: (id) => builderApi.getTownhouses(id),
    save: (id, data) => builderApi.replaceTownhouses(id, data),
  },
  semi_detached: {
    kind: 'semi_detached',
    form: 'semi_detached',
    segment: 'houses',
    title: 'Geminados',
    noun: 'geminados',
    heading: 'Comece pelos geminados',
    loadError: 'Não foi possível carregar os geminados.',
    saveError: 'Não foi possível salvar os geminados.',
    load: (id) => builderApi.getHouseAndLot(id),
    save: (id, data) => builderApi.replaceHouseAndLot(id, data),
  },
}

function rowKindFromPath(pathname: string): RowKind {
  return pathname.includes('/townhouses') ? 'townhouse' : 'semi_detached'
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

const ROW_WIZARD_STEPS = [
  { id: 1, label: 'Dados básicos', description: 'Identificação e endereço' },
  { id: 2, label: 'Estrutura', description: 'Quadras e lotes' },
  { id: 3, label: 'Revisão estrutural', description: 'Confirma as quadras' },
  { id: 4, label: 'Fotos e descritivo', description: 'Apresentação do projeto' },
] as const satisfies readonly WizardStepView[]

const housesGuide = {
  icon: HomeIcon,
  title: 'Do endereço às casas',
  blurb: 'Cada lote já nasce com a ficha da casa para o corretor vender o pacote completo.',
  steps: [
    { icon: LayersIcon, title: 'Comece pela fileira', text: 'O primeiro lote já está na quadra. A segunda quadra pede o padrão de nomes.' },
    { icon: CopyPlusIcon, title: 'Copie a ficha', text: 'Duplique lotes preservando a casa, com número novo.' },
    { icon: ListChecksIcon, title: 'Revise antes de publicar', text: 'Confira quadras, casas e preços em um só lugar.' },
  ],
}

const SINGLE_ROW_NAME = 'Quadra'

let draftKey = 0

function nextKey(): string {
  draftKey += 1
  return `house-lot-${draftKey}`
}

function blankRow(): BlockDraft {
  return {
    key: nextKey(),
    name: SINGLE_ROW_NAME,
    lots: [blankLot('1')],
  }
}

function blocksFromStructure(blocks: HouseAndLotBlock[]): BlockDraft[] {
  return blocks.length > 0 ? blocks.map(fromApi) : [blankRow()]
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
    house: emptyHouseSheet(),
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

function isGeneratedBlockName(name: string): boolean {
  for (let index = 0; index < 26; index += 1) {
    if (name === blockName(index, 'letters') || name === blockName(index, 'numbers')) {
      return true
    }
  }

  return false
}

function acceptsSeriesRename(name: string, index: number): boolean {
  const trimmed = name.trim()

  return (
    trimmed === ''
    || trimmed === SINGLE_ROW_NAME
    || trimmed === blockName(index, 'letters')
    || trimmed === blockName(index, 'numbers')
  )
}

function isPlainRow(name: string): boolean {
  const trimmed = name.trim()

  return trimmed === '' || trimmed === SINGLE_ROW_NAME || acceptsSeriesRename(trimmed, 0)
}

function fromApi(block: HouseAndLotBlock): BlockDraft {
  return {
    key: block.id,
    id: block.id,
    name: block.name,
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
      house: houseSheetFromApi(lot.house),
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

function buildStructurePayload(blocks: BlockDraft[]): HouseAndLotStructurePayload['blocks'] | string {
  const payload: HouseAndLotStructurePayload['blocks'] = []

  for (const block of blocks) {
    const lots: HouseAndLotStructurePayload['blocks'][number]['lots'] = []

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
      const house = houseSheetPayload(lot.house)

      if ([area, frontage, rear, leftSide, rightSide, price].some((value) => Number.isNaN(value)) || (house.ok === false && house.reason === 'number')) {
        return `O lote ${lot.code} tem um número inválido.`
      }

      if (house.ok === false) {
        return `O lote ${lot.code} precisa de 1 ou 2 vagas.`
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
        house: house.house,
      })
    }

    payload.push({
      ...(block.id ? { id: block.id } : {}),
      name: block.name.trim() || 'Quadra',
      layout: 'single',
      lots,
    })
  }

  return payload
}

export function HouseAndLotPage() {
  const { buildingId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const row = rowScreens[rowKindFromPath(location.pathname)]
  const fromState = (location.state as WizardLocationState | null)?.step
  const [form, setForm] = useState<BuildingIdentityForm>(emptyIdentityForm)
  const [deliveryMonth, setDeliveryMonth] = useState('')
  const [readyToMove, setReadyToMove] = useState(false)
  const [blockNaming, setBlockNaming] = useState<BlockNaming>('letters')
  const [clipboard, setClipboard] = useState<Pick<LotDraft, 'areaM2' | 'frontageM' | 'rearM' | 'leftSideM' | 'rightSideM' | 'corner' | 'price' | 'house'> | null>(null)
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

    void builderApi
      .getBuilding(buildingId)
      .then(async (building) => {
        if (cancelled) {
          return
        }

        if (building.form !== row.form) {
          navigate(buildingEditorPath(building), { replace: true })
          return
        }

        const structure = await row.load(buildingId)
        if (cancelled) {
          return
        }

        setForm(identityFromBuilding(building))
        setDeliveryMonth(building.delivery_month ?? '')
        setReadyToMove(Boolean(building.delivery_month) && Boolean(building.ready_to_move))
        setBlockNaming(building.block_naming === 'numbers' ? 'numbers' : 'letters')
        setDescription(building.description ?? '')
        setStatus(listingStatus(building))
        setUpdatingExisting(Boolean(building.wizard_completed_at) || building.published)
        setBlocks(blocksFromStructure(structure.blocks))
        const step = resumeWizardUiStep(building.wizard_step, fromState)
        setCurrentStep(step)
        setMaxReachable(Math.max(step, building.wizard_step ?? 1, 1))
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(errorMessage(caught, row.loadError))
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
  }, [buildingId, fromState, navigate, row])

  function goToStep(step: number) {
    setCurrentStep(step)
    setMaxReachable((current) => Math.max(current, step))
  }

  function chooseBlockNaming(naming: BlockNaming) {
    setBlockNaming(naming)
    setBlocks((current) =>
      current.map((block, index) =>
        acceptsSeriesRename(block.name, index) ? { ...block, name: blockName(index, naming) } : block,
      ),
    )
  }

  function addBlock() {
    setBlocks((current) => {
      if (current.length === 0) {
        return [blankRow()]
      }

      const base =
        current.length === 1
          ? current.map((block, index) => ({
              ...block,
              name: acceptsSeriesRename(block.name, index) ? blockName(index, blockNaming) : block.name,
            }))
          : current

      return [
        ...base,
        {
          key: nextKey(),
          name: blockName(base.length, blockNaming),
          lots: [blankLot('1')],
        },
      ]
    })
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
    setBlocks((current) => {
      const next = current.filter((block) => block.key !== blockKey || block.lots.some((lot) => lot.locked))
      if (next.length === 1 && isGeneratedBlockName(next[0].name.trim())) {
        return [{ ...next[0], name: SINGLE_ROW_NAME }]
      }

      return next
    })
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
              house: { ...origin.house },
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
      house: { ...lot.house },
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
              lots: block.lots.map((lot) =>
                lot.key === lotKey && !lot.locked ? { ...lot, ...patch, house: { ...patch.house } } : lot,
              ),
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

  function updateHouse(blockKey: string, lotKey: string, patch: Partial<HouseSheetDraft>) {
    setBlocks((current) =>
      current.map((block) =>
        block.key === blockKey
          ? {
              ...block,
              lots: block.lots.map((lot) =>
                lot.key === lotKey ? { ...lot, house: { ...lot.house, ...patch } } : lot,
              ),
            }
          : block,
      ),
    )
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
      form: row.form,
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
      navigate(`/buildings/${saved.id}/${row.segment}`, { replace: true, state: { step: 2 } })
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

    const structure = await row.save(buildingId, { blocks: payload })
    setBlocks(blocksFromStructure(structure.blocks))
    await builderApi.updateBuilding(buildingId, { wizard_step: 2, block_naming: blockNaming })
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
      setError(errorMessage(caught, row.saveError))
    } finally {
      setSaving(false)
    }
  }

  const priceModeLocked = blocks.some((block) => block.lots.some((lot) => lot.price.trim() !== ''))
  const selectedLotKey = side?.kind === 'lot' ? side.key : null
  const selectedHouse = blocks
    .flatMap((block) => block.lots.map((lot) => ({ block, lot })))
    .find((item) => item.lot.key === selectedLotKey) ?? null
  const selectedBlock = selectedHouse?.block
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
      title={
        updatingExisting
          ? `Editar ${name || row.noun}`
          : buildingId
            ? 'Continuar cadastro'
            : row.title
      }
      detail={
        <>
          {name && !updatingExisting ? <span className="truncate text-base font-medium">{name}</span> : null}
          {!updatingExisting && isDraft ? <Badge variant="secondary">Rascunho</Badge> : null}
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando {row.noun}...</p>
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
          steps={ROW_WIZARD_STEPS}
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
                heading={row.heading}
                subheading="Informe os dados de identificação e o endereço. Depois, organize as quadras."
                priceLegend="Valor dos lotes"
                guide={housesGuide}
              />
              <DeliveryFields
                idPrefix={row.segment}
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
                <p className="text-sm text-muted-foreground">
                  {blocks.length > 1
                    ? 'Monte as quadras e as fichas de casa de cada lote.'
                    : 'A fileira já começa com um lote. Outra quadra define o padrão dos nomes.'}
                </p>
              </div>
              {blocks.length > 1 ? (
                <BlockNamingFields value={blockNaming} onChange={chooseBlockNaming} name="row-block-naming" />
              ) : null}
              <PlotBlockStack
                icon={HomeIcon}
                selectedLotKey={selectedLotKey}
                selectedBlockKey={selectedBlock?.key ?? null}
                blocks={blocks.map((block) => ({
                  key: block.key,
                  name: block.name,
                  showName: !(blocks.length === 1 && isPlainRow(block.name)),
                  locked: block.lots.some((lot) => lot.locked),
                  lots: block.lots.map((lot) => ({
                    key: lot.key,
                    code: lot.code,
                    price: lot.price,
                    areaM2: lot.areaM2,
                    status: lot.status,
                    locked: lot.locked,
                    bedrooms: lot.house.bedrooms,
                    bathrooms: lot.house.bathrooms,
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
                detail={selectedHouse ? (
                    <Card size="sm">
                      <CardHeader>
                        <CardTitle>Lote {selectedHouse.lot.code}</CardTitle>
                      </CardHeader>
                      <CardContent className="grid gap-3 sm:grid-cols-2">
                            <Field>
                              <FieldLabel htmlFor={`${selectedHouse.lot.key}-code`}>Número do lote</FieldLabel>
                              <Input
                                id={`${selectedHouse.lot.key}-code`}
                                value={selectedHouse.lot.code}
                                disabled={selectedHouse.lot.locked}
                                onChange={(event) => updateLot(selectedHouse.block.key, selectedHouse.lot.key, { code: event.target.value })}
                              />
                            </Field>
                            <PlotLandFields
                              lotKey={selectedHouse.lot.key}
                              lot={selectedHouse.lot}
                              disabled={selectedHouse.lot.locked}
                              onChange={(patch) => updateLot(selectedHouse.block.key, selectedHouse.lot.key, patch)}
                            />
                            <Field>
                              <FieldLabel htmlFor={`${selectedHouse.lot.key}-price`}>Preço</FieldLabel>
                              <Input
                                id={`${selectedHouse.lot.key}-price`}
                                value={selectedHouse.lot.price}
                                disabled={selectedHouse.lot.locked}
                                onChange={(event) => updateLot(selectedHouse.block.key, selectedHouse.lot.key, { price: event.target.value })}
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`${selectedHouse.lot.key}-status`}>Situação</FieldLabel>
                              <select
                                id={`${selectedHouse.lot.key}-status`}
                                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                                value={selectedHouse.lot.status}
                                disabled={selectedHouse.lot.locked}
                                onChange={(event) => updateLot(selectedHouse.block.key, selectedHouse.lot.key, { status: event.target.value })}
                              >
                                {STATUSES.map(([value, label]) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </Field>
                            <HouseSheetFields
                              idPrefix={selectedHouse.lot.key}
                              house={selectedHouse.lot.house}
                              disabled={selectedHouse.lot.locked}
                              onChange={(patch) => updateHouse(selectedHouse.block.key, selectedHouse.lot.key, patch)}
                            />
                            <div className="flex gap-2 sm:col-span-2">
                              <Button type="button" variant="outline" onClick={() => duplicateLot(selectedHouse.block.key, selectedHouse.lot.key)}>
                                Duplicar
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                disabled={selectedHouse.lot.locked}
                                onClick={() => removeLot(selectedHouse.block.key, selectedHouse.lot.key)}
                              >
                                Remover lote
                              </Button>
                            </div>
                      </CardContent>
                    </Card>
              ) : selectedBlock ? (
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>
                      {blocks.length === 1 && isPlainRow(selectedBlock.name) ? 'Lotes' : selectedBlock.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {blocks.length === 1 && isPlainRow(selectedBlock.name) ? null : (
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
                    )}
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
                    <CardTitle>Casa</CardTitle>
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
              kind="row"
              name={name}
              place={place}
              priceMode={form.priceMode}
              blocks={blocks.map((block) => ({
                name: blocks.length === 1 && isPlainRow(block.name) ? '' : block.name,
                lots: block.lots,
              }))}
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
