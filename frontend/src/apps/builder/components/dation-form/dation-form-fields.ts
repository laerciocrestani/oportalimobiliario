import type { DationEncumbrance, DationKind, DationOccupancy, DationWrite } from '@/lib/api'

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

export function blank(value: string): string | null {
  const trimmed = value.trim()

  return trimmed === '' ? null : trimmed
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

function addressIsReady(fields: DationGeneralFields): boolean {
  const zip = fields.zip.replace(/\D/g, '')

  return zip.length === 8
    && fields.street.trim() !== ''
    && fields.number.trim() !== ''
    && fields.neighborhood.trim() !== ''
    && fields.city.trim() !== ''
    && /^[A-Za-z]{2}$/.test(fields.state.trim())
}

function parseBrlPrice(value: string): number | null {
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
