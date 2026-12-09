export type CoverImage = {
  id: number
  url: string
}

export type CheapestUnit = {
  code: string
  price: string | null
  price_base?: string | null
  price_competence?: string | null
  price_incc_current?: string | null
  area_m2: string | null
  floor: number | null
}

export type PublicBuilder = {
  name: string
  email: string | null
  phone: string | null
}

export type PublicBuilderCatalogItem = {
  slug: string
  name: string
  logo_url: string | null
  address: string | null
  buildings_count: number
  available_units_count: number
}

export type PublicBuilderCatalogDetail = PublicBuilderCatalogItem & {
  buildings: PublicBuildingListItem[]
}

export type PublicBuildingListItem = {
  id: number
  slug: string
  name: string
  description: string | null
  city: string | null
  state: string | null
  seo_title: string | null
  seo_description: string | null
  units_count: number
  form?: 'vertical' | 'subdivision' | 'house' | 'townhouse' | 'semi_detached' | null
  cheapest_unit: CheapestUnit | null
  cover_image: CoverImage | null
  builder?: PublicBuilder | null
  delivery_label?: string | null
}

export type PublicAmenity = {
  id: number
  slug: string
  name: string
  active: boolean
}

export type PublicLotPlot = {
  area_m2: string | null
  frontage_m: string | null
  rear_m: string | null
  left_side_m: string | null
  right_side_m: string | null
  corner: boolean
}

export type PublicLotHouse = {
  built_area_m2?: string | null
  bedrooms?: number | null
  suites?: number | null
  bathrooms?: number | null
  parking_spaces?: number | null
}

export type PublicUnit = {
  id: number
  code: string
  floor: number | null
  area_m2: string | null
  private_area_m2?: string | null
  bedrooms?: number | null
  bathrooms?: number | null
  suites?: number | null
  price: string | null
  price_base?: string | null
  price_competence?: string | null
  price_incc_current?: string | null
  status: string
  role?: 'habitable' | 'garage' | string | null
  amenities?: PublicAmenity[]
  block?: { id: string; name: string } | null
  plot?: PublicLotPlot | null
  house?: PublicLotHouse | null
}

export type PublicBuildingDetail = PublicBuildingListItem & {
  units?: PublicUnit[]
  category?: string | null
  street?: string | null
  number?: string | null
  neighborhood?: string | null
  complement?: string | null
  zip?: string | null
  amenities?: PublicAmenity[]
  ceiling_type?: string | null
  opening_type?: string | null
  flooring_type?: string | null
  solar_position?: string | null
  sun_period?: string | null
}

export type PublicBuildingMedia = {
  id: number
  url: string
  mime_type: string
  original_name: string
  sort_order: number
  category?: string | null
}

export class PublicApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
    this.name = 'PublicApiError'
  }
}

const API_BASE = import.meta.env.PUBLIC_API_BASE_URL ?? 'http://api.localhost:8011/api'

async function fetchPublic<T>(path: string): Promise<T> {
  const base = API_BASE.replace(/\/$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `${base}${normalizedPath}`

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  })

  if (!response.ok) {
    throw new PublicApiError(`API error ${response.status}`, response.status)
  }

  return response.json() as Promise<T>
}

/** O HTML público é aberto no navegador. No Docker, a API interna é `backend`. */
export function browserApiUrl(path: string): string {
  const base = API_BASE.replace(/\/$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  try {
    const url = new URL(`${base}${normalizedPath}`)

    if (url.hostname === 'backend') {
      url.hostname = 'api.localhost'
      url.port = '8011'
    }

    return url.toString()
  } catch {
    return `${base}${normalizedPath}`
  }
}

export function publicMediaUrl(relativeUrl: string): string {
  const base = API_BASE.replace(/\/$/, '')
  const path = relativeUrl.startsWith('/') ? relativeUrl : `/${relativeUrl}`

  return `${base}${path}`
}

export function listBuildings(): Promise<PublicBuildingListItem[]> {
  return fetchPublic<PublicBuildingListItem[]>('/public/buildings')
}

export function listBuilders(): Promise<PublicBuilderCatalogItem[]> {
  return fetchPublic<PublicBuilderCatalogItem[]>('/public/builders')
}

export function getBuilder(slug: string): Promise<PublicBuilderCatalogDetail> {
  return fetchPublic<PublicBuilderCatalogDetail>(`/public/builders/${encodeURIComponent(slug)}`)
}

export function getBuildingBySlug(slug: string): Promise<PublicBuildingDetail> {
  return fetchPublic<PublicBuildingDetail>(`/public/buildings/${encodeURIComponent(slug)}`)
}

export function listBuildingMedia(slug: string): Promise<PublicBuildingMedia[]> {
  return fetchPublic<PublicBuildingMedia[]>(`/public/buildings/${encodeURIComponent(slug)}/media`)
}

export async function fetchSitemapXml(): Promise<string> {
  const base = API_BASE.replace(/\/$/, '')
  const response = await fetch(`${base}/public/sitemap.xml`, {
    headers: { Accept: 'application/xml' },
  })

  if (!response.ok) {
    throw new PublicApiError(`Sitemap error ${response.status}`, response.status)
  }

  return response.text()
}

export async function fetchRobotsTxt(): Promise<string> {
  const base = API_BASE.replace(/\/$/, '')
  const response = await fetch(`${base}/public/robots.txt`, {
    headers: { Accept: 'text/plain' },
  })

  if (!response.ok) {
    throw new PublicApiError(`Robots error ${response.status}`, response.status)
  }

  return response.text()
}
