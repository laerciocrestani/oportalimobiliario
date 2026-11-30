import { useEffect, useState, type FormEvent } from 'react'
import { CopyPlusIcon, LandPlotIcon, LayersIcon, ListChecksIcon } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  BuildingWizardIdentityStep,
  emptyIdentityForm,
  type BuildingIdentityForm,
} from '@/apps/builder/components/BuildingWizardIdentityStep'
import { BuildingWizardMediaStep } from '@/apps/builder/components/BuildingWizardMediaStep'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { FormWizardChrome } from '@/apps/builder/components/FormWizardChrome'
import { PlotFormReviewStep } from '@/apps/builder/components/PlotFormReviewStep'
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
  depthM: string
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
    { icon: LayersIcon, title: 'Monte as quadras', text: 'Escolha modelo simples ou duplo e a quantidade de lotes.' },
    { icon: CopyPlusIcon, title: 'Ajuste lote a lote', text: 'Área, frente, profundidade, esquina e preço.' },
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
    depthM: '',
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

function blockName(index: number): string {
  const letter = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[index]

  return letter ? `Quadra ${letter}` : `Quadra ${index + 1}`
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
      depthM: lot.depth_m ?? '',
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
      const depth = numberOrNull(lot.depthM)
      const price = numberOrNull(lot.price)

      if ([area, frontage, depth, price].some((value) => Number.isNaN(value))) {
        return `O lote ${lot.code} tem um número inválido.`
      }

      lots.push({
        ...(lot.id ? { id: lot.id } : {}),
        code: lot.code.trim(),
        area_m2: area,
        frontage_m: frontage,
        depth_m: depth,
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
  const [quantity, setQuantity] = useState(1)
  const [blocks, setBlocks] = useState<BlockDraft[]>([])
  const [description, setDescription] = useState('')
  const [isDraft, setIsDraft] = useState(true)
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
        setDescription(building.description ?? '')
        setIsDraft(!building.published)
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

  function addBlock(layout: BlockLayout) {
    const count = Math.min(200, Math.max(1, quantity))
    setBlocks((current) => [
      ...current,
      {
        key: nextKey(),
        name: blockName(current.length),
        layout,
        lots: Array.from({ length: count }, (_, index) => blankLot(String(index + 1))),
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
    setBlocks((current) =>
      current.map((block) => {
        if (block.key !== blockKey) {
          return block
        }

        const source = block.lots.find((lot) => lot.key === lotKey)
        if (!source) {
          return block
        }

        return {
          ...block,
          lots: [
            ...block.lots,
            {
              ...source,
              key: nextKey(),
              id: undefined,
              code: nextLotCode(block.lots),
              status: 'available',
              locked: false,
            },
          ],
        }
      }),
    )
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
      published: !isDraft,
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
          isDraft={isDraft}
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
            />
          ) : null}

          {currentStep === 2 ? (
            <div className="flex flex-col gap-5">
              <div>
                <h2 className="text-base font-semibold">Estrutura</h2>
                <p className="text-sm text-muted-foreground">Monte as quadras e os lotes do empreendimento.</p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <Field className="w-40">
                  <FieldLabel htmlFor="subdivision-quantity">Quantidade de lotes</FieldLabel>
                  <Input
                    id="subdivision-quantity"
                    type="number"
                    min={1}
                    max={200}
                    value={quantity}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                  />
                </Field>
                <Button type="button" variant="outline" onClick={() => addBlock('single')}>
                  Adicionar quadra simples
                </Button>
                <Button type="button" variant="outline" onClick={() => addBlock('double')}>
                  Adicionar quadra dupla
                </Button>
              </div>
              <div className="flex flex-col gap-4">
                {blocks.map((block) => {
                  const locked = block.lots.some((lot) => lot.locked)

                  return (
                    <Card key={block.key}>
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between gap-3">
                          <Input
                            aria-label={`Nome da ${block.name}`}
                            value={block.name}
                            onChange={(event) =>
                              setBlocks((current) =>
                                current.map((item) =>
                                  item.key === block.key ? { ...item, name: event.target.value } : item,
                                ),
                              )
                            }
                          />
                          <span className="text-sm font-normal text-muted-foreground">
                            {block.layout === 'single' ? 'Simples' : 'Duas colunas'}
                          </span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-4">
                        {block.lots.map((lot) => (
                          <div key={lot.key} className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-6">
                            <Field>
                              <FieldLabel htmlFor={`${lot.key}-code`}>Número do lote</FieldLabel>
                              <Input
                                id={`${lot.key}-code`}
                                value={lot.code}
                                disabled={lot.locked}
                                onChange={(event) => updateLot(block.key, lot.key, { code: event.target.value })}
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`${lot.key}-area`}>Área (m²)</FieldLabel>
                              <Input
                                id={`${lot.key}-area`}
                                value={lot.areaM2}
                                disabled={lot.locked}
                                onChange={(event) => updateLot(block.key, lot.key, { areaM2: event.target.value })}
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`${lot.key}-frontage`}>Frente (m)</FieldLabel>
                              <Input
                                id={`${lot.key}-frontage`}
                                value={lot.frontageM}
                                disabled={lot.locked}
                                onChange={(event) => updateLot(block.key, lot.key, { frontageM: event.target.value })}
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`${lot.key}-depth`}>Profundidade (m)</FieldLabel>
                              <Input
                                id={`${lot.key}-depth`}
                                value={lot.depthM}
                                disabled={lot.locked}
                                onChange={(event) => updateLot(block.key, lot.key, { depthM: event.target.value })}
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`${lot.key}-price`}>Preço</FieldLabel>
                              <Input
                                id={`${lot.key}-price`}
                                value={lot.price}
                                disabled={lot.locked}
                                onChange={(event) => updateLot(block.key, lot.key, { price: event.target.value })}
                              />
                            </Field>
                            <Field>
                              <FieldLabel htmlFor={`${lot.key}-status`}>Situação</FieldLabel>
                              <select
                                id={`${lot.key}-status`}
                                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                                value={lot.status}
                                disabled={lot.locked}
                                onChange={(event) => updateLot(block.key, lot.key, { status: event.target.value })}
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
                                checked={lot.corner}
                                disabled={lot.locked}
                                onChange={(event) => updateLot(block.key, lot.key, { corner: event.target.checked })}
                              />
                              Esquina
                            </label>
                            <div className="flex gap-2 md:col-span-5">
                              <Button type="button" variant="outline" onClick={() => duplicateLot(block.key, lot.key)}>
                                Duplicar
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                disabled={lot.locked}
                                onClick={() => removeLot(block.key, lot.key)}
                              >
                                Remover lote
                              </Button>
                            </div>
                          </div>
                        ))}
                        <div className="flex gap-2">
                          <Button type="button" variant="outline" onClick={() => addLot(block.key)}>
                            Adicionar lote
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={locked}
                            onClick={() => removeBlock(block.key)}
                          >
                            Remover quadra
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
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
                isDraft={isDraft}
                generating={generating}
                generateHint={generateHint}
                onDescriptionChange={setDescription}
                onDraftChange={setIsDraft}
                onGenerate={() => void generateDescription()}
              />
            </div>
          ) : null}
        </FormWizardChrome>
      )}
    </BuilderDashboardShell>
  )
}
