import type { HouseSheet, HouseSheetInput } from '@/lib/api'

export type HouseSheetDraft = {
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

export function emptyHouseSheet(): HouseSheetDraft {
  return {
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

function text(value: string | number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value)
}

export function houseSheetFromApi(house: HouseSheet | null | undefined): HouseSheetDraft {
  return {
    builtAreaM2: text(house?.built_area_m2),
    bedrooms: text(house?.bedrooms),
    suites: text(house?.suites),
    bathrooms: text(house?.bathrooms),
    powderRooms: text(house?.powder_rooms),
    balconies: text(house?.balconies),
    parkingSpaces: text(house?.parking_spaces || 1),
    solar: house?.solar_position ?? '',
    sun: house?.sun_period ?? '',
    ceiling: house?.ceiling_type ?? '',
    opening: house?.opening_type ?? '',
    flooring: house?.flooring_type ?? '',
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

export type HouseSheetPayloadResult =
  | { ok: true; house: HouseSheetInput }
  | { ok: false; reason: 'number' | 'parking' }

export function houseSheetPayload(draft: HouseSheetDraft): HouseSheetPayloadResult {
  const built = numberOrNull(draft.builtAreaM2)
  const bedrooms = intOrNull(draft.bedrooms)
  const suites = intOrNull(draft.suites)
  const bathrooms = intOrNull(draft.bathrooms)
  const powderRooms = intOrNull(draft.powderRooms)
  const balconies = intOrNull(draft.balconies)
  const parking = Number(draft.parkingSpaces)

  if ([built, bedrooms, suites, bathrooms, powderRooms, balconies].some((value) => Number.isNaN(value))) {
    return { ok: false, reason: 'number' }
  }

  if (parking !== 1 && parking !== 2) {
    return { ok: false, reason: 'parking' }
  }

  return {
    ok: true,
    house: {
      built_area_m2: built,
      bedrooms,
      suites,
      bathrooms,
      powder_rooms: powderRooms,
      balconies,
      parking_spaces: parking,
      solar_position: draft.solar || null,
      sun_period: draft.sun || null,
      ceiling_type: draft.ceiling || null,
      opening_type: draft.opening || null,
      flooring_type: draft.flooring || null,
    },
  }
}
