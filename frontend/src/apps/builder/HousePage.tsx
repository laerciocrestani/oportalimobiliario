import { useEffect, useState, type FormEvent } from 'react'
import { HomeIcon, ListChecksIcon } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { BuildingWizardIdentityStep } from '@/apps/builder/components/BuildingWizardIdentityStep'
import { BuildingWizardMediaStep } from '@/apps/builder/components/BuildingWizardMediaStep'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { DeliveryFields } from '@/apps/builder/components/DeliveryFields'
import { FormWizardChrome } from '@/apps/builder/components/FormWizardChrome'
import { HouseSheetFields } from '@/apps/builder/components/HouseSheetFields'
import { PlotLandFields } from '@/apps/builder/components/PlotLandFields'
import { emptyIdentityForm, type BuildingIdentityForm } from '@/apps/builder/lib/building-identity-form'
import { buildingEditorPath, listingStatus, listingUpdate, type ListingStatus } from '@/apps/builder/lib/building-card'
import { identityFromBuilding, identityUpdatePayload } from '@/apps/builder/lib/building-form'
import { emptyHouseSheet, houseSheetFromApi, houseSheetPayload, type HouseSheetDraft } from '@/apps/builder/lib/house-sheet'
import { resumeWizardUiStep, WIZARD_LAST_STEP, type WizardStepView } from '@/apps/builder/lib/wizard-steps'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiRequestError, builderApi, type HouseUnit } from '@/lib/api'

type HouseDraft = {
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

type WizardLocationState = {
  step?: number
}

const HOUSE_WIZARD_STEPS = [
  { id: 1, label: 'Dados básicos', description: 'Identificação e endereço' },
  { id: 2, label: 'Casa', description: 'Terreno e casa' },
  { id: 3, label: 'Revisão', description: 'Confirma a ficha' },
  { id: 4, label: 'Fotos e descritivo', description: 'Apresentação do projeto' },
] as const satisfies readonly WizardStepView[]

const STATUSES = [
  ['available', 'Disponível'],
  ['pre_reserved', 'Pré-reserva'],
  ['reserved', 'Reservado'],
  ['sold', 'Vendido'],
  ['unavailable', 'Indisponível'],
] as const

const houseGuide = {
  icon: HomeIcon,
  title: 'Da identidade à casa',
  blurb: 'Uma casa e um terreno, no mesmo empreendimento.',
  steps: [
    { icon: HomeIcon, title: 'Ficha única', text: 'Terreno e casa entram uma vez.' },
    { icon: ListChecksIcon, title: 'Revise antes de publicar', text: 'O corretor reserva essa casa.' },
  ],
}

function emptyHouseDraft(): HouseDraft {
  return {
    code: '1',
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

function sheetFromUnit(unit: HouseUnit): HouseDraft {
  return {
    code: unit.code,
    areaM2: unit.area_m2 ?? '',
    frontageM: unit.frontage_m ?? '',
    rearM: unit.rear_m ?? '',
    leftSideM: unit.left_side_m ?? '',
    rightSideM: unit.right_side_m ?? '',
    corner: unit.corner,
    price: unit.price ?? '',
    status: unit.status,
    locked: unit.locked,
    house: houseSheetFromApi(unit.house),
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

function HouseReviewStep({
  name,
  place,
  priceMode,
  sheet,
  onEditIdentity,
  onEditSheet,
}: {
  name: string
  place: string
  priceMode: 'incc' | 'fixed'
  sheet: HouseDraft
  onEditIdentity: () => void
  onEditSheet: () => void
}) {
  const price = sheet.price.trim()

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-semibold">Revisão da ficha</h2>
        <p className="text-sm text-muted-foreground">
          {name || 'Empreendimento'}
          {place ? ` · ${place}` : ''}
          {priceMode === 'fixed' ? ' · Valor fixo' : ' · INCC'}
        </p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Código</dt>
          <dd>{sheet.code}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Terreno</dt>
          <dd>{sheet.areaM2.trim() ? `${sheet.areaM2} m²` : 'Área não informada'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Casa</dt>
          <dd>{sheet.house.builtAreaM2.trim() ? `${sheet.house.builtAreaM2} m²` : 'Área construída não informada'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Quartos</dt>
          <dd>{sheet.house.bedrooms.trim() || 'Não informado'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Preço</dt>
          <dd>{price || 'Não informado'}</dd>
        </div>
      </dl>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onEditIdentity}>
          Editar dados básicos
        </Button>
        <Button type="button" variant="outline" onClick={onEditSheet}>
          Editar ficha
        </Button>
      </div>
    </div>
  )
}

export function HousePage() {
  const { buildingId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const fromState = (location.state as WizardLocationState | null)?.step
  const [form, setForm] = useState<BuildingIdentityForm>(emptyIdentityForm)
  const [deliveryMonth, setDeliveryMonth] = useState('')
  const [readyToMove, setReadyToMove] = useState(false)
  const [sheet, setSheet] = useState<HouseDraft>(emptyHouseDraft)
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<ListingStatus>('draft')
  const isDraft = status === 'draft'
  const [updatingExisting, setUpdatingExisting] = useState(false)
  const [accepted, setAccepted] = useState(!buildingId)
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

        if (building.form !== 'house') {
          navigate(buildingEditorPath(building), { replace: true })
          return
        }

        const structure = await builderApi.getHouse(buildingId)
        if (cancelled) {
          return
        }

        setForm(identityFromBuilding(building))
        setDeliveryMonth(building.delivery_month ?? '')
        setReadyToMove(Boolean(building.delivery_month) && Boolean(building.ready_to_move))
        setDescription(building.description ?? '')
        setStatus(listingStatus(building))
        setUpdatingExisting(Boolean(building.wizard_completed_at) || building.published)
        setSheet(structure.unit ? sheetFromUnit(structure.unit) : emptyHouseDraft())
        const step = resumeWizardUiStep(building.wizard_step, fromState)
        setCurrentStep(step)
        setMaxReachable(Math.max(step, building.wizard_step ?? 1, 1))
        setAccepted(true)
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(errorMessage(caught, 'Não foi possível carregar a casa.'))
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
  }, [buildingId, fromState, navigate])

  function goToStep(step: number) {
    setCurrentStep(step)
    setMaxReachable((current) => Math.max(current, step))
  }

  function patchSheet(patch: Partial<HouseDraft>) {
    setSheet((current) => ({ ...current, ...patch }))
  }

  function patchHouse(patch: Partial<HouseSheetDraft>) {
    setSheet((current) => ({ ...current, house: { ...current.house, ...patch } }))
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
      form: 'house' as const,
      delivery_month: deliveryMonth || null,
      ready_to_move: Boolean(deliveryMonth) && readyToMove,
      published: false,
      wizard_step: 1,
    }
    const saved = buildingId
      ? await builderApi.updateBuilding(buildingId, payload)
      : await builderApi.createBuilding(payload)

    if (!buildingId) {
      navigate(`/buildings/${saved.id}/house`, { replace: true, state: { step: 2 } })
      return
    }

    goToStep(2)
  }

  async function persistSheet() {
    if (!buildingId) {
      return
    }

    if (sheet.code.trim() === '') {
      setError('A casa precisa de um código.')
      return
    }

    const area = numberOrNull(sheet.areaM2)
    const frontage = numberOrNull(sheet.frontageM)
    const rear = numberOrNull(sheet.rearM)
    const leftSide = numberOrNull(sheet.leftSideM)
    const rightSide = numberOrNull(sheet.rightSideM)
    const price = numberOrNull(sheet.price)
    const house = houseSheetPayload(sheet.house)

    if ([area, frontage, rear, leftSide, rightSide, price].some((value) => Number.isNaN(value)) || (house.ok === false && house.reason === 'number')) {
      setError('A casa tem um número inválido.')
      return
    }

    if (house.ok === false) {
      setError('A casa precisa de 1 ou 2 vagas.')
      return
    }

    const structure = await builderApi.replaceHouse(buildingId, {
      code: sheet.code.trim(),
      area_m2: area,
      frontage_m: frontage,
      rear_m: rear,
      left_side_m: leftSide,
      right_side_m: rightSide,
      corner: sheet.corner,
      price,
      status: sheet.status,
      house: house.house,
    })
    if (structure.unit) {
      setSheet(sheetFromUnit(structure.unit))
    }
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
        await persistSheet()
      } else if (currentStep === 3) {
        persistReview()
      } else {
        await persistPublish()
      }
    } catch (caught) {
      setError(errorMessage(caught, 'Não foi possível salvar a casa.'))
    } finally {
      setSaving(false)
    }
  }

  const name = form.name.trim()
  const place = [form.neighborhood, form.city, form.state].filter(Boolean).join(' · ')
  const canContinue = currentStep === 1
    ? name !== ''
    : currentStep === 2
      ? sheet.code.trim() !== ''
      : Boolean(buildingId)

  return (
    <BuilderDashboardShell
      fill
      title={updatingExisting ? `Editar ${name || 'casa'}` : buildingId ? 'Continuar cadastro' : 'Casa'}
      detail={
        <>
          {name && !updatingExisting ? <span className="truncate text-base font-medium">{name}</span> : null}
          {!updatingExisting && isDraft ? <Badge variant="secondary">Rascunho</Badge> : null}
        </>
      }
    >
      {accepted ? (
        <FormWizardChrome
          currentStep={currentStep}
          maxReachable={maxReachable}
          saving={saving}
          canContinue={canContinue}
          listingStatus={status}
          updatingExisting={updatingExisting}
          error={error}
          steps={HOUSE_WIZARD_STEPS}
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
                priceModeLocked={sheet.price.trim() !== ''}
                heading="Comece pela casa"
                subheading="Informe a identificação e o endereço. Depois, a ficha do terreno e da casa."
                priceLegend="Valor da casa"
                guide={houseGuide}
              />
              <DeliveryFields
                idPrefix="house"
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
                <h2 className="text-base font-semibold">Terreno e casa</h2>
                <p className="text-sm text-muted-foreground">Uma ficha só, deste empreendimento.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="house-code">Código</FieldLabel>
                  <Input
                    id="house-code"
                    value={sheet.code}
                    disabled={sheet.locked}
                    onChange={(event) => patchSheet({ code: event.target.value })}
                  />
                </Field>
                <PlotLandFields
                  lotKey="house"
                  lot={sheet}
                  disabled={sheet.locked}
                  onChange={patchSheet}
                />
                <Field>
                  <FieldLabel htmlFor="house-price">Preço</FieldLabel>
                  <Input
                    id="house-price"
                    value={sheet.price}
                    disabled={sheet.locked}
                    onChange={(event) => patchSheet({ price: event.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="house-status">Situação</FieldLabel>
                  <select
                    id="house-status"
                    className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                    value={sheet.status}
                    disabled={sheet.locked}
                    onChange={(event) => patchSheet({ status: event.target.value })}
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
                    checked={sheet.corner}
                    disabled={sheet.locked}
                    onChange={(event) => patchSheet({ corner: event.target.checked })}
                  />
                  Esquina
                </label>
                <HouseSheetFields
                  idPrefix="house"
                  house={sheet.house}
                  disabled={sheet.locked}
                  onChange={patchHouse}
                />
              </div>
            </div>
          ) : null}

          {currentStep === 3 ? (
            <HouseReviewStep
              name={name}
              place={place}
              priceMode={form.priceMode}
              sheet={sheet}
              onEditIdentity={() => goToStep(1)}
              onEditSheet={() => goToStep(2)}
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
      ) : (
        <div className="flex flex-col gap-3">
          {loading ? <p className="text-sm text-muted-foreground">Carregando casa...</p> : null}
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </BuilderDashboardShell>
  )
}
