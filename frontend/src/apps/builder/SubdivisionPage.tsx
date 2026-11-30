import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BuilderDashboardShell } from '@/apps/builder/components/BuilderDashboardShell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  ApiRequestError,
  builderApi,
  type BlockLayout,
  type Building,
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

const STATUSES = [
  ['available', 'Disponível'],
  ['pre_reserved', 'Pré-reserva'],
  ['reserved', 'Reservado'],
  ['sold', 'Vendido'],
  ['unavailable', 'Indisponível'],
] as const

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

function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    const first = Object.values(error.errors ?? {}).flat()[0]
    return first ?? error.message
  }

  return 'Não foi possível salvar o loteamento.'
}

export function SubdivisionPage() {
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

    void Promise.all([builderApi.getBuilding(buildingId), builderApi.getSubdivision(buildingId)])
      .then(([building, structure]) => {
        if (cancelled) {
          return
        }

        if (building.form !== 'subdivision') {
          setError('Este empreendimento não é um loteamento.')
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

  async function save() {
    if (name.trim() === '') {
      setError('Informe o nome do loteamento.')
      return
    }

    const payload: SubdivisionStructurePayload['blocks'] = []

    for (const block of blocks) {
      const lots: SubdivisionStructurePayload['blocks'][number]['lots'] = []

      for (const lot of block.lots) {
        if (lot.code.trim() === '') {
          setError('Cada lote precisa de um número.')
          return
        }

        const area = numberOrNull(lot.areaM2)
        const frontage = numberOrNull(lot.frontageM)
        const depth = numberOrNull(lot.depthM)
        const price = numberOrNull(lot.price)

        if ([area, frontage, depth, price].some((value) => Number.isNaN(value))) {
          setError(`O lote ${lot.code} tem um número inválido.`)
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
        form: 'subdivision' as const,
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
      const structure = await builderApi.replaceSubdivision(building.id, { blocks: payload })

      if (!buildingId) {
        navigate(`/buildings/${building.id}/subdivision`)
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
    <BuilderDashboardShell title="Loteamento">
      {loading ? <p>Carregando loteamento...</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="subdivision-name">Nome do empreendimento</FieldLabel>
          <Input id="subdivision-name" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="subdivision-category">Finalidade</FieldLabel>
          <select
            id="subdivision-category"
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
            <input
              type="radio"
              name="subdivision-price-mode"
              value="incc"
              checked={priceMode === 'incc'}
              onChange={() => setPriceMode('incc')}
            />
            INCC
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="subdivision-price-mode"
              value="fixed"
              checked={priceMode === 'fixed'}
              onChange={() => setPriceMode('fixed')}
            />
            Valor fixo em reais
          </label>
        </fieldset>
        <div className="grid gap-4 md:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="subdivision-zip">CEP</FieldLabel>
            <Input id="subdivision-zip" value={zip} onChange={(event) => setZip(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="subdivision-street">Rua</FieldLabel>
            <Input id="subdivision-street" value={street} onChange={(event) => setStreet(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="subdivision-number">Número</FieldLabel>
            <Input id="subdivision-number" value={number} onChange={(event) => setNumber(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="subdivision-neighborhood">Bairro</FieldLabel>
            <Input
              id="subdivision-neighborhood"
              value={neighborhood}
              onChange={(event) => setNeighborhood(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="subdivision-city">Cidade</FieldLabel>
            <Input id="subdivision-city" value={city} onChange={(event) => setCity(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="subdivision-state">UF</FieldLabel>
            <Input id="subdivision-state" value={state} onChange={(event) => setState(event.target.value)} />
          </Field>
        </div>
      </FieldGroup>

      <div className="mt-6 flex flex-wrap items-end gap-3">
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
                      <Button type="button" variant="outline" disabled={lot.locked} onClick={() => removeLot(block.key, lot.key)}>
                        Remover lote
                      </Button>
                    </div>
                  </div>
                ))}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => addLot(block.key)}>
                    Adicionar lote
                  </Button>
                  <Button type="button" variant="outline" disabled={locked} onClick={() => removeBlock(block.key)}>
                    Remover quadra
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Button className="mt-6" type="button" onClick={() => void save()} disabled={saving || loading}>
        {saving ? 'Salvando...' : 'Salvar loteamento'}
      </Button>
    </BuilderDashboardShell>
  )
}
