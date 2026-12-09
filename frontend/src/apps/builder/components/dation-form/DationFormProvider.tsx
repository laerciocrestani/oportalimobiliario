import { createContext, use, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  builderApi,
  type Dation,
  type DationEncumbrance,
  type DationKind,
  type DationOccupancy,
  type DationMedia,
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
  dationId?: string
  loading: boolean
  saving: boolean
  lookingUpCep: boolean
  cepHint: string | null
  error: string | null
  media: DationMedia[]
}

type DationFormActions = {
  selectTab: (tab: DationTab) => void
  updateField: <K extends keyof DationGeneralFields>(key: K, value: DationGeneralFields[K]) => void
  lookupCep: () => void
  uploadMedia: (file: File) => void
  moveMedia: (index: number, direction: -1 | 1) => void
  removeMedia: (mediaId: number) => void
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

function blank(value: string): string | null {
  const trimmed = value.trim()

  return trimmed === '' ? null : trimmed
}

export function generalPayload(fields: DationGeneralFields): DationWrite {
  const price = fields.price_brl.trim().replace(',', '.')

  return {
    kind: fields.kind || null,
    price_brl: price === '' ? null : price,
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
  const [loading, setLoading] = useState(Boolean(dationId))
  const [saving, setSaving] = useState(false)
  const [lookingUpCep, setLookingUpCep] = useState(false)
  const [cepHint, setCepHint] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [media, setMedia] = useState<DationMedia[]>([])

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
          setMedia(dation.media ?? [])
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

  async function uploadMedia(file: File) {
    if (!dationId) {
      return
    }

    const created = await builderApi.uploadDationMedia(dationId, file)
    setMedia((current) => [...current, created].toSorted((a, b) => a.sort_order - b.sort_order))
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
    setMedia(await builderApi.reorderDationMedia(dationId, next.map((photo) => photo.id)))
  }

  async function removeMedia(mediaId: number) {
    if (!dationId) {
      return
    }

    await builderApi.deleteDationMedia(dationId, mediaId)
    setMedia((current) => current.filter((photo) => photo.id !== mediaId))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload = generalPayload(fields)

    try {
      if (dationId) {
        await builderApi.updateDation(dationId, payload)
      } else {
        const created = await builderApi.createDation(payload)
        navigate(`/dations/${created.id}`, { replace: true })
      }
    } catch {
      setError('Não foi possível salvar a ficha.')
    } finally {
      setSaving(false)
    }
  }

  const value: DationFormContextValue = {
    state: {
      tab,
      fields,
      dationId,
      loading,
      saving,
      lookingUpCep,
      cepHint,
      error,
      media,
    },
    actions: {
      selectTab: setTab,
      updateField,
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
      save: (event) => {
        void save(event)
      },
    },
  }

  return <DationFormContext value={value}>{children}</DationFormContext>
}
