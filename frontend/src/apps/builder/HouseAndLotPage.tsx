import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import {
  CEILING_OPTIONS,
  FLOORING_OPTIONS,
  OPENING_OPTIONS,
  SOLAR_OPTIONS,
  SUN_PERIOD_OPTIONS,
} from '@/apps/builder/lib/unit-spec'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  ApiRequestError,
  builderApi,
  type BlockLayout,
  type Building,
  type HouseAndLotBlock,
  type HouseAndLotStructurePayload,
  type HouseCategoryKind,
} from '@/lib/api'

type HouseDraft = {
  category: HouseCategoryKind
  builtAreaM2: string
  bedrooms: string
  suites: string
  bathrooms: string
  powderRooms: string
  balconies: string
  parkingSpaces: string
  solar: string
  sun: string
  ceiling: string
  opening: string
  flooring: string
}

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
  house: HouseDraft
}

type BlockDraft = {
  key: string
  id?: string
  name: string
  layout: BlockLayout
  lots: LotDraft[]
}

const STATUSES = [
  ['available', 'Disponível'],
  ['pre_reserved', 'Pré-reserva'],
  ['reserved', 'Reservado'],
  ['sold', 'Vendido'],
  ['unavailable', 'Indisponível'],
] as const

const HOUSE_CATEGORIES = [
  ['house', 'Casa'],
  ['two_story', 'Sobrado'],
  ['semi_detached', 'Geminada'],
] as const

let draftKey = 0

function nextKey(): string {
  draftKey += 1
  return `house-lot-${draftKey}`
}

function blankHouse(): HouseDraft {
  return {
    category: 'house',
    builtAreaM2: '',
    bedrooms: '',
    suites: '',
    bathrooms: '',
    powderRooms: '',
    balconies: '',
    parkingSpaces: '1',
    solar: '',
    sun: '',
    ceiling: '',
    opening: '',
    flooring: '',
  }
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
    house: blankHouse(),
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

function text(value: string | number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value)
}

function fromApi(block: HouseAndLotBlock): BlockDraft {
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
      house: {
        category: lot.house?.category ?? 'house',
        builtAreaM2: text(lot.house?.built_area_m2),
        bedrooms: text(lot.house?.bedrooms),
        suites: text(lot.house?.suites),
        bathrooms: text(lot.house?.bathrooms),
        powderRooms: text(lot.house?.powder_rooms),
        balconies: text(lot.house?.balconies),
        parkingSpaces: text(lot.house?.parking_spaces || 1),
        solar: lot.house?.solar_position ?? '',
        sun: lot.house?.sun_period ?? '',
        ceiling: lot.house?.ceiling_type ?? '',
        opening: lot.house?.opening_type ?? '',
        flooring: lot.house?.flooring_type ?? '',
      },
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

function intOrNull(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') {
    return null
  }

  const parsed = Number(trimmed)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : Number.NaN
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    const first = Object.values(error.errors ?? {}).flat()[0]
    return first ?? error.message
  }

  return 'Não foi possível salvar as casas com terreno.'
}

function Choice({
  id,
  label,
  value,
  options,
  disabled,
  allowEmpty,
  onChange,
}: {
  id: string
  label: string
  value: string
  options: ReadonlyArray<{ value: string; label: string }>
  disabled?: boolean
  allowEmpty?: boolean
  onChange: (value: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {allowEmpty ? <option value="">Não informado</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function HouseAndLotPage() {
  const { buildingId } = useParams()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [category, setCategory] = useState<NonNullable<Building['category']>>('residential')
  const [priceMode, setPriceMode] = useState<NonNullable<Building['price_mode']>>('incc')
  const [zip, setZip] = useState('')
  const [street, setStreet] = useState('')
  const [number, setNumber] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [blocks, setBlocks] = useState<BlockDraft[]>([])
  const [loading, setLoading] = useState(Boolean(buildingId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!buildingId) {
      return
    }

    let cancelled = false

    void Promise.all([builderApi.getBuilding(buildingId), builderApi.getHouseAndLot(buildingId)])
      .then(([building, structure]) => {
        if (cancelled) {
          return
        }

        if (building.form !== 'house_and_lot') {
          setError('Este empreendimento não é de casas com terreno.')
          return
        }

        setName(building.name)
        setCategory(building.category ?? 'residential')
        setPriceMode(building.price_mode ?? 'incc')
        setZip(building.zip ?? '')
        setStreet(building.street ?? '')
        setNumber(building.number ?? '')
        setNeighborhood(building.neighborhood ?? '')
        setCity(building.city ?? '')
        setState(building.state ?? '')
        setBlocks(structure.blocks.map(fromApi))
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(errorMessage(caught))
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
  }, [buildingId])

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
              house: { ...source.house },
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

  function updateHouse(blockKey: string, lotKey: string, patch: Partial<HouseDraft>) {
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

  async function save() {
    if (name.trim() === '') {
      setError('Informe o nome do empreendimento.')
      return
    }

    const payload: HouseAndLotStructurePayload['blocks'] = []

    for (const block of blocks) {
      const lots: HouseAndLotStructurePayload['blocks'][number]['lots'] = []

      for (const lot of block.lots) {
        if (lot.code.trim() === '') {
          setError('Cada lote precisa de um número.')
          return
        }

        const area = numberOrNull(lot.areaM2)
        const frontage = numberOrNull(lot.frontageM)
        const depth = numberOrNull(lot.depthM)
        const price = numberOrNull(lot.price)
        const built = numberOrNull(lot.house.builtAreaM2)
        const bedrooms = intOrNull(lot.house.bedrooms)
        const suites = intOrNull(lot.house.suites)
        const bathrooms = intOrNull(lot.house.bathrooms)
        const powderRooms = intOrNull(lot.house.powderRooms)
        const balconies = intOrNull(lot.house.balconies)
        const parking = Number(lot.house.parkingSpaces)

        if ([area, frontage, depth, price, built, bedrooms, suites, bathrooms, powderRooms, balconies].some((value) => Number.isNaN(value))) {
          setError(`O lote ${lot.code} tem um número inválido.`)
          return
        }

        if (parking !== 1 && parking !== 2) {
          setError(`O lote ${lot.code} precisa de 1 ou 2 vagas.`)
          return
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
          house: {
            category: lot.house.category,
            built_area_m2: built,
            bedrooms,
            suites,
            bathrooms,
            powder_rooms: powderRooms,
            balconies,
            parking_spaces: parking,
            solar_position: lot.house.solar || null,
            sun_period: lot.house.sun || null,
            ceiling_type: lot.house.ceiling || null,
            opening_type: lot.house.opening || null,
            flooring_type: lot.house.flooring || null,
          },
        })
      }

      payload.push({
        ...(block.id ? { id: block.id } : {}),
        name: block.name.trim() || 'Quadra',
        layout: block.layout,
        lots,
      })
    }

    setSaving(true)
    setError(null)

    try {
      const identity = {
        name: name.trim(),
        form: 'house_and_lot' as const,
        category,
        price_mode: priceMode,
        zip: zip || null,
        street: street || null,
        number: number || null,
        neighborhood: neighborhood || null,
        city: city || null,
        state: state || null,
      }
      const building = buildingId
        ? await builderApi.updateBuilding(buildingId, identity)
        : await builderApi.createBuilding(identity)
      const structure = await builderApi.replaceHouseAndLot(building.id, { blocks: payload })

      if (!buildingId) {
        navigate(`/buildings/${building.id}/houses`)
        return
      }

      setBlocks(structure.blocks.map(fromApi))
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <BuilderDashboardShell title="Casas com terreno">
      {loading ? <p>Carregando casas com terreno...</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="houses-name">Nome do empreendimento</FieldLabel>
          <Input id="houses-name" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="houses-category">Finalidade</FieldLabel>
          <select
            id="houses-category"
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
            value={category}
            onChange={(event) => setCategory(event.target.value as NonNullable<Building['category']>)}
          >
            <option value="residential">Residencial</option>
            <option value="commercial">Comercial</option>
            <option value="mixed">Misto</option>
          </select>
        </Field>
        <fieldset className="flex flex-wrap gap-4">
          <legend className="text-sm font-medium">Valor dos lotes</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="houses-price-mode" value="incc" checked={priceMode === 'incc'} onChange={() => setPriceMode('incc')} />
            INCC
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="houses-price-mode" value="fixed" checked={priceMode === 'fixed'} onChange={() => setPriceMode('fixed')} />
            Valor fixo em reais
          </label>
        </fieldset>
        <div className="grid gap-4 md:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="houses-city">Cidade</FieldLabel>
            <Input id="houses-city" value={city} onChange={(event) => setCity(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="houses-state">UF</FieldLabel>
            <Input id="houses-state" value={state} onChange={(event) => setState(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="houses-street">Rua</FieldLabel>
            <Input id="houses-street" value={street} onChange={(event) => setStreet(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="houses-number">Número</FieldLabel>
            <Input id="houses-number" value={number} onChange={(event) => setNumber(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="houses-neighborhood">Bairro</FieldLabel>
            <Input id="houses-neighborhood" value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="houses-zip">CEP</FieldLabel>
            <Input id="houses-zip" value={zip} onChange={(event) => setZip(event.target.value)} />
          </Field>
        </div>
      </FieldGroup>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <Field className="w-40">
          <FieldLabel htmlFor="houses-quantity">Quantidade de lotes</FieldLabel>
          <Input
            id="houses-quantity"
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

      <div className="mt-6 flex flex-col gap-4">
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
                        current.map((item) => (item.key === block.key ? { ...item, name: event.target.value } : item)),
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
                  <div key={lot.key} className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-4">
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-code`}>Número do lote</FieldLabel>
                      <Input id={`${lot.key}-code`} value={lot.code} disabled={lot.locked} onChange={(event) => updateLot(block.key, lot.key, { code: event.target.value })} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-area`}>Área do terreno (m²)</FieldLabel>
                      <Input id={`${lot.key}-area`} value={lot.areaM2} disabled={lot.locked} onChange={(event) => updateLot(block.key, lot.key, { areaM2: event.target.value })} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-price`}>Preço</FieldLabel>
                      <Input id={`${lot.key}-price`} value={lot.price} disabled={lot.locked} onChange={(event) => updateLot(block.key, lot.key, { price: event.target.value })} />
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
                    <Choice
                      id={`${lot.key}-category`}
                      label="Categoria da casa"
                      value={lot.house.category}
                      disabled={lot.locked}
                      options={HOUSE_CATEGORIES.map(([value, label]) => ({ value, label }))}
                      onChange={(value) => updateHouse(block.key, lot.key, { category: value as HouseCategoryKind })}
                    />
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-built`}>Área construída (m²)</FieldLabel>
                      <Input id={`${lot.key}-built`} value={lot.house.builtAreaM2} disabled={lot.locked} onChange={(event) => updateHouse(block.key, lot.key, { builtAreaM2: event.target.value })} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-bedrooms`}>Quartos</FieldLabel>
                      <Input id={`${lot.key}-bedrooms`} value={lot.house.bedrooms} disabled={lot.locked} onChange={(event) => updateHouse(block.key, lot.key, { bedrooms: event.target.value })} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-suites`}>Suítes</FieldLabel>
                      <Input id={`${lot.key}-suites`} value={lot.house.suites} disabled={lot.locked} onChange={(event) => updateHouse(block.key, lot.key, { suites: event.target.value })} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-bathrooms`}>Banheiros</FieldLabel>
                      <Input id={`${lot.key}-bathrooms`} value={lot.house.bathrooms} disabled={lot.locked} onChange={(event) => updateHouse(block.key, lot.key, { bathrooms: event.target.value })} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-powder`}>Lavabos</FieldLabel>
                      <Input id={`${lot.key}-powder`} value={lot.house.powderRooms} disabled={lot.locked} onChange={(event) => updateHouse(block.key, lot.key, { powderRooms: event.target.value })} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor={`${lot.key}-balconies`}>Sacadas</FieldLabel>
                      <Input id={`${lot.key}-balconies`} value={lot.house.balconies} disabled={lot.locked} onChange={(event) => updateHouse(block.key, lot.key, { balconies: event.target.value })} />
                    </Field>
                    <Choice
                      id={`${lot.key}-parking`}
                      label="Vagas"
                      value={lot.house.parkingSpaces}
                      disabled={lot.locked}
                      options={[{ value: '1', label: '1' }, { value: '2', label: '2' }]}
                      onChange={(value) => updateHouse(block.key, lot.key, { parkingSpaces: value })}
                    />
                    <Choice id={`${lot.key}-solar`} label="Posição solar" value={lot.house.solar} options={SOLAR_OPTIONS} allowEmpty disabled={lot.locked} onChange={(value) => updateHouse(block.key, lot.key, { solar: value })} />
                    <Choice id={`${lot.key}-sun`} label="Sol" value={lot.house.sun} options={SUN_PERIOD_OPTIONS} allowEmpty disabled={lot.locked} onChange={(value) => updateHouse(block.key, lot.key, { sun: value })} />
                    <Choice id={`${lot.key}-ceiling`} label="Forro" value={lot.house.ceiling} options={CEILING_OPTIONS} allowEmpty disabled={lot.locked} onChange={(value) => updateHouse(block.key, lot.key, { ceiling: value })} />
                    <Choice id={`${lot.key}-opening`} label="Abertura" value={lot.house.opening} options={OPENING_OPTIONS} allowEmpty disabled={lot.locked} onChange={(value) => updateHouse(block.key, lot.key, { opening: value })} />
                    <Choice id={`${lot.key}-flooring`} label="Piso" value={lot.house.flooring} options={FLOORING_OPTIONS} allowEmpty disabled={lot.locked} onChange={(value) => updateHouse(block.key, lot.key, { flooring: value })} />
                    <div className="flex gap-2 md:col-span-4">
                      <Button type="button" variant="outline" onClick={() => duplicateLot(block.key, lot.key)}>
                        Duplicar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={lot.locked}
                        onClick={() =>
                          setBlocks((current) =>
                            current.map((item) =>
                              item.key === block.key
                                ? { ...item, lots: item.lots.filter((entry) => entry.key !== lot.key || entry.locked) }
                                : item,
                            ),
                          )
                        }
                      >
                        Remover lote
                      </Button>
                    </div>
                  </div>
                ))}
                <Button type="button" variant="outline" disabled={locked} onClick={() => setBlocks((current) => current.filter((item) => item.key !== block.key || item.lots.some((lot) => lot.locked)))}>
                  Remover quadra
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Button className="mt-6" type="button" onClick={() => void save()} disabled={saving || loading}>
        {saving ? 'Salvando...' : 'Salvar casas com terreno'}
      </Button>
    </BuilderDashboardShell>
  )
}
