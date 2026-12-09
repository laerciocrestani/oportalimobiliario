import { createContext, use, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  builderApi,
  type Dation,
  type DationEncumbrance,
  type DationKind,
  type DationOccupancy,
  type DationMedia,
  type DationStatus,
  type DationTopography,
  type DationWrite,
} from '@/lib/api'

export type DationTab = 'general' | 'features' | 'description' | 'photos'

export type DationGeneralFields = {
  kind: DationKind | ''
  price_brl: string
  zip: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
  occupancy: DationOccupancy | ''
  encumbrance: DationEncumbrance | ''
  encumbrance_notes: string
  registry_number: string
  previous_owner_name: string
  previous_owner_cpf: string
}

export type DationFeatureFields = {
  land_area_m2: string
  built_area_m2: string
  private_area_m2: string
  topography: DationTopography | ''
  walled: '' | 'yes' | 'no'
  bedrooms: string
  suites: string
  bathrooms: string
  parking_spaces: string
  floor_number: string
  condominium_name: string
  amenity_ids: number[]
}

export const emptyDationFeatureFields: DationFeatureFields = {
  land_area_m2: '',
  built_area_m2: '',
  private_area_m2: '',
  topography: '',
  walled: '',
  bedrooms: '',
  suites: '',
  bathrooms: '',
  parking_spaces: '',
  floor_number: '',
  condominium_name: '',
  amenity_ids: [],
}

const featureKeys = [
  'land_area_m2',
  'built_area_m2',
  'private_area_m2',
  'topography',
  'walled',
  'bedrooms',
  'suites',
  'bathrooms',
  'parking_spaces',
  'floor_number',
  'condominium_name',
] as const satisfies ReadonlyArray<keyof DationFeatureFields>

const featuresByKind: Record<DationKind, ReadonlyArray<(typeof featureKeys)[number]>> = {
  land: ['land_area_m2', 'topography', 'walled'],
  house: ['land_area_m2', 'built_area_m2', 'bedrooms', 'suites', 'bathrooms', 'parking_spaces'],
  apartment: ['private_area_m2', 'bedrooms', 'suites', 'bathrooms', 'parking_spaces', 'floor_number', 'condominium_name'],
}

export function retainForKind(kind: DationKind | '', features: DationFeatureFields): DationFeatureFields {
  const allowed = new Set<string>(kind === '' ? [] : featuresByKind[kind])
  const next = { ...features }

  for (const key of featureKeys) {
    if (!allowed.has(key)) {
      next[key] = ''
    }
  }

  return next
}

export const emptyDationGeneralFields: DationGeneralFields = {
  kind: '',
  price_brl: '',
  zip: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  occupancy: '',
  encumbrance: '',
  encumbrance_notes: '',
  registry_number: '',
  previous_owner_name: '',
  previous_owner_cpf: '',
}

type DationFormState = {
  tab: DationTab
  fields: DationGeneralFields
  features: DationFeatureFields
  dationId?: string
  loading: boolean
  saving: boolean
  lookingUpCep: boolean
  cepHint: string | null
  error: string | null
  media: DationMedia[]
  description: string
  status: DationStatus
  publishing: boolean
}

type DationFormActions = {
  selectTab: (tab: DationTab) => void
  updateField: <K extends keyof DationGeneralFields>(key: K, value: DationGeneralFields[K]) => void
  updateFeature: <K extends keyof DationFeatureFields>(key: K, value: DationFeatureFields[K]) => void
  toggleAmenity: (id: number, selected: boolean) => void
  lookupCep: () => void
  uploadMedia: (file: File) => void
  moveMedia: (index: number, direction: -1 | 1) => void
  removeMedia: (mediaId: number) => void
  setDescription: (description: string) => void
  publish: () => void
  unpublish: () => void
  save: (event: FormEvent) => void
}

type DationFormContextValue = {
  state: DationFormState
  actions: DationFormActions
}

const DationFormContext = createContext<DationFormContextValue | null>(null)

export function useDationForm(): DationFormContextValue {
  const value = use(DationFormContext)

  if (value === null) {
    throw new Error('O formulário da dação precisa do provider.')
  }

  return value
}

export function publishReasons(fields: DationGeneralFields, photoCount: number): string[] {
  const reasons: string[] = []

  if (!addressIsReady(fields)) {
    reasons.push('Informe o endereço completo para publicar.')
  }

  if (photoCount < 1) {
    reasons.push('Inclua ao menos uma foto para publicar.')
  }

  return reasons
}

function addressIsReady(fields: DationGeneralFields): boolean {
  const zip = fields.zip.replace(/\D/g, '')

  return zip.length === 8
    && fields.street.trim() !== ''
    && fields.number.trim() !== ''
    && fields.neighborhood.trim() !== ''
    && fields.city.trim() !== ''
    && /^[A-Za-z]{2}$/.test(fields.state.trim())
}

function serverErrorMessage(err: unknown, fallback: string): string {
  if (typeof err !== 'object' || err === null || !('status' in err) || err.status !== 422) {
    return fallback
  }

  if ('errors' in err && err.errors && typeof err.errors === 'object') {
    const messages = Object.values(err.errors as Record<string, unknown>)
      .flatMap((value) => (Array.isArray(value) ? value : []))
      .filter((value): value is string => typeof value === 'string' && value !== '')

    if (messages.length > 0) {
      return messages.join(' ')
    }
  }

  if ('message' in err && typeof err.message === 'string' && err.message !== '') {
    return err.message
  }

  return fallback
}

function blank(value: string): string | null {
  const trimmed = value.trim()

  return trimmed === '' ? null : trimmed
}

export function parseBrlPrice(value: string): number | null {
  const trimmed = value.trim()

  if (trimmed === '') {
    return null
  }

  const normalized = trimmed.includes(',')
    ? trimmed.replaceAll('.', '').replace(',', '.')
    : /^\d{1,3}(\.\d{3})+$/.test(trimmed)
      ? trimmed.replaceAll('.', '')
      : trimmed

  const parsed = Number(normalized)

  return Number.isFinite(parsed) ? parsed : null
}

export function generalPayload(fields: DationGeneralFields): DationWrite {
  return {
    kind: fields.kind || null,
    price_brl: parseBrlPrice(fields.price_brl),
    zip: fields.zip || null,
    street: blank(fields.street),
    number: blank(fields.number),
    complement: blank(fields.complement),
    neighborhood: blank(fields.neighborhood),
    city: blank(fields.city),
    state: blank(fields.state)?.toUpperCase() ?? null,
    occupancy: fields.occupancy || null,
    encumbrance: fields.encumbrance || null,
    encumbrance_notes: fields.encumbrance === 'encumbered' ? blank(fields.encumbrance_notes) : null,
    registry_number: blank(fields.registry_number),
    previous_owner_name: blank(fields.previous_owner_name),
    previous_owner_cpf: blank(fields.previous_owner_cpf),
  }
}

function numeric(value: string): number | null {
  const trimmed = value.trim().replace(',', '.')

  if (trimmed === '') {
    return null
  }

  const parsed = Number(trimmed)

  return Number.isFinite(parsed) ? parsed : null
}

export function featurePayload(kind: DationKind | '', features: DationFeatureFields): DationWrite {
  const allowed = new Set<string>(kind === '' ? [] : featuresByKind[kind])
  const payload: DationWrite = {
    amenity_ids: features.amenity_ids,
  }

  if (allowed.has('land_area_m2')) {
    payload.land_area_m2 = numeric(features.land_area_m2)
  }

  if (allowed.has('built_area_m2')) {
    payload.built_area_m2 = numeric(features.built_area_m2)
  }

  if (allowed.has('private_area_m2')) {
    payload.private_area_m2 = numeric(features.private_area_m2)
  }

  if (allowed.has('topography')) {
    payload.topography = features.topography || null
  }

  if (allowed.has('walled')) {
    payload.walled = features.walled === '' ? null : features.walled === 'yes'
  }

  if (allowed.has('bedrooms')) {
    payload.bedrooms = numeric(features.bedrooms)
    payload.suites = numeric(features.suites)
    payload.bathrooms = numeric(features.bathrooms)
    payload.parking_spaces = numeric(features.parking_spaces)
  }

  if (allowed.has('floor_number')) {
    payload.floor_number = numeric(features.floor_number)
  }

  if (allowed.has('condominium_name')) {
    payload.condominium_name = blank(features.condominium_name)
  }

  return payload
}

export function fieldsFromDation(dation: Dation): DationGeneralFields {
  return {
    kind: dation.kind ?? '',
    price_brl: dation.price_brl ?? '',
    zip: (dation.zip ?? '').replace(/\D/g, '').slice(0, 8),
    street: dation.street ?? '',
    number: dation.number ?? '',
    complement: dation.complement ?? '',
    neighborhood: dation.neighborhood ?? '',
    city: dation.city ?? '',
    state: dation.state ?? '',
    occupancy: dation.occupancy ?? '',
    encumbrance: dation.encumbrance ?? '',
    encumbrance_notes: dation.encumbrance_notes ?? '',
    registry_number: dation.registry_number ?? '',
    previous_owner_name: dation.previous_owner_name ?? '',
    previous_owner_cpf: dation.previous_owner_cpf ?? '',
  }
}

export function featuresFromDation(dation: Dation): DationFeatureFields {
  return {
    land_area_m2: dation.land_area_m2 ?? '',
    built_area_m2: dation.built_area_m2 ?? '',
    private_area_m2: dation.private_area_m2 ?? '',
    topography: dation.topography ?? '',
    walled: dation.walled == null ? '' : dation.walled ? 'yes' : 'no',
    bedrooms: dation.bedrooms == null ? '' : String(dation.bedrooms),
    suites: dation.suites == null ? '' : String(dation.suites),
    bathrooms: dation.bathrooms == null ? '' : String(dation.bathrooms),
    parking_spaces: dation.parking_spaces == null ? '' : String(dation.parking_spaces),
    floor_number: dation.floor_number == null ? '' : String(dation.floor_number),
    condominium_name: dation.condominium_name ?? '',
    amenity_ids: dation.amenity_ids ?? [],
  }
}

export function DationFormProvider({
  dationId,
  children,
}: {
  dationId?: string
  children: ReactNode
}) {
  const navigate = useNavigate()
  const [tab, setTab] = useState<DationTab>('general')
  const [fields, setFields] = useState<DationGeneralFields>(emptyDationGeneralFields)
  const [features, setFeatures] = useState<DationFeatureFields>(emptyDationFeatureFields)
  const [loading, setLoading] = useState(Boolean(dationId))
  const [saving, setSaving] = useState(false)
  const [lookingUpCep, setLookingUpCep] = useState(false)
  const [cepHint, setCepHint] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [media, setMedia] = useState<DationMedia[]>([])
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<DationStatus>('draft')
  const [publishing, setPublishing] = useState(false)

  useEffect(() => {
    if (!dationId) {
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)

    void builderApi.getDation(dationId)
      .then((dation) => {
        if (active) {
          setFields(fieldsFromDation(dation))
          setFeatures(featuresFromDation(dation))
          setMedia(dation.media ?? [])
          setDescription(dation.description ?? '')
          setStatus(dation.status)
        }
      })
      .catch(() => {
        if (active) {
          setError('Não foi possível carregar a ficha.')
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [dationId])

  function updateField<K extends keyof DationGeneralFields>(key: K, value: DationGeneralFields[K]) {
    setFields((current) => {
      const next = { ...current, [key]: value }

      if (key === 'encumbrance' && value !== 'encumbered') {
        next.encumbrance_notes = ''
      }

      return next
    })

    if (key === 'kind') {
      setFeatures((current) => retainForKind(value as DationKind | '', current))
    }
  }

  function updateFeature<K extends keyof DationFeatureFields>(key: K, value: DationFeatureFields[K]) {
    setFeatures((current) => ({ ...current, [key]: value }))
  }

  function toggleAmenity(id: number, selected: boolean) {
    setFeatures((current) => ({
      ...current,
      amenity_ids: selected
        ? [...current.amenity_ids, id]
        : current.amenity_ids.filter((item) => item !== id),
    }))
  }

  async function lookupCep() {
    if (fields.zip.length !== 8) {
      return
    }

    setLookingUpCep(true)
    setCepHint(null)

    try {
      const address = await builderApi.lookupCep(fields.zip)
      setFields((current) => ({
        ...current,
        street: address.street || current.street,
        neighborhood: address.neighborhood || current.neighborhood,
        city: address.city || current.city,
        state: address.state || current.state,
      }))
    } catch (err) {
      const status = typeof err === 'object' && err !== null && 'status' in err ? Number(err.status) : 0
      setCepHint(
        status === 404
          ? 'CEP não encontrado. Preencha o endereço manualmente.'
          : 'Não foi possível consultar o CEP. Preencha o endereço manualmente.',
      )
    } finally {
      setLookingUpCep(false)
    }
  }

  function writePayload(): DationWrite {
    return {
      ...generalPayload(fields),
      ...featurePayload(fields.kind, features),
      description: blank(description),
    }
  }

  function applySavedStatus(saved: { status?: DationStatus } | null | undefined) {
    if (saved?.status === 'draft' || saved?.status === 'published') {
      setStatus(saved.status)
    }
  }

  async function uploadMedia(file: File) {
    if (!dationId) {
      return
    }

    setError(null)

    try {
      const created = await builderApi.uploadDationMedia(dationId, file)
      setMedia((current) => [...current, created].toSorted((a, b) => a.sort_order - b.sort_order))
    } catch (err: unknown) {
      setError(serverErrorMessage(err, 'Não foi possível enviar a foto.'))
    }
  }

  async function moveMedia(index: number, direction: -1 | 1) {
    if (!dationId) {
      return
    }

    const target = index + direction
    if (target < 0 || target >= media.length) {
      return
    }

    const next = media.slice()
    const [item] = next.splice(index, 1)
    if (!item) {
      return
    }
    next.splice(target, 0, item)
    setError(null)

    try {
      setMedia(await builderApi.reorderDationMedia(dationId, next.map((photo) => photo.id)))
    } catch (err: unknown) {
      setError(serverErrorMessage(err, 'Não foi possível reordenar as fotos.'))
    }
  }

  async function removeMedia(mediaId: number) {
    if (!dationId) {
      return
    }

    setError(null)

    try {
      await builderApi.deleteDationMedia(dationId, mediaId)
      const remaining = media.filter((photo) => photo.id !== mediaId)
      setMedia(remaining)

      if (remaining.length === 0) {
        setStatus('draft')
      }
    } catch (err: unknown) {
      setError(serverErrorMessage(err, 'Não foi possível excluir a foto.'))
    }
  }

  async function publish() {
    if (!dationId || publishing || publishReasons(fields, media.length).length > 0) {
      return
    }

    setPublishing(true)
    setError(null)

    try {
      applySavedStatus(await builderApi.updateDation(dationId, writePayload()))
      const published = await builderApi.publishDation(dationId)
      setStatus(published.status)
    } catch (err: unknown) {
      setError(serverErrorMessage(err, 'Não foi possível publicar a ficha.'))
    } finally {
      setPublishing(false)
    }
  }

  async function unpublish() {
    if (!dationId || publishing) {
      return
    }

    setPublishing(true)
    setError(null)

    try {
      const draft = await builderApi.unpublishDation(dationId)
      setStatus(draft.status)
    } catch (err: unknown) {
      setError(serverErrorMessage(err, 'Não foi possível voltar a ficha para rascunho.'))
    } finally {
      setPublishing(false)
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload = writePayload()

    try {
      if (dationId) {
        applySavedStatus(await builderApi.updateDation(dationId, payload))
      } else {
        const created = await builderApi.createDation(payload)
        navigate(`/dations/${created.id}`, { replace: true })
      }
    } catch (err: unknown) {
      setError(serverErrorMessage(err, 'Não foi possível salvar a ficha.'))
    } finally {
      setSaving(false)
    }
  }

  const value: DationFormContextValue = {
    state: {
      tab,
      fields,
      features,
      dationId,
      loading,
      saving,
      lookingUpCep,
      cepHint,
      error,
      media,
      description,
      status,
      publishing,
    },
    actions: {
      selectTab: setTab,
      updateField,
      updateFeature,
      toggleAmenity,
      lookupCep: () => {
        void lookupCep()
      },
      uploadMedia: (file) => {
        void uploadMedia(file)
      },
      moveMedia: (index, direction) => {
        void moveMedia(index, direction)
      },
      removeMedia: (mediaId) => {
        void removeMedia(mediaId)
      },
      setDescription,
      publish: () => {
        void publish()
      },
      unpublish: () => {
        void unpublish()
      },
      save: (event) => {
        void save(event)
      },
    },
  }

  return <DationFormContext value={value}>{children}</DationFormContext>
}
