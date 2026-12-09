import type { DashboardRole } from '@/config/dashboard-nav'

export type PortalProfile = DashboardRole | 'public'

const HOST_PROFILE: Record<string, PortalProfile> = {
  'construtora.localhost': 'builder',
  'corretor.localhost': 'broker',
  'admin.localhost': 'admin',
  'construtora.oportalimobiliario.com.br': 'builder',
  'corretor.oportalimobiliario.com.br': 'broker',
  'admin.oportalimobiliario.com.br': 'admin',
}

const DEV_PORTAL_URLS: Record<PortalProfile, string> = {
  builder: 'http://construtora.localhost:5173',
  broker: 'http://corretor.localhost:5173',
  admin: 'http://admin.localhost:5173',
  public: 'http://www.localhost:4321',
}

const PROD_PORTAL_URLS: Record<PortalProfile, string> = {
  builder: 'https://construtora.oportalimobiliario.com.br',
  broker: 'https://corretor.oportalimobiliario.com.br',
  admin: 'https://admin.oportalimobiliario.com.br',
  public: 'https://diadimoveis.com.br',
}

function isProductionHost(hostname: string): boolean {
  return (
    hostname.endsWith('oportalimobiliario.com.br') ||
    hostname.endsWith('diadimoveis.com.br')
  )
}

function resolvePortalUrls(): Record<PortalProfile, string> {
  if (typeof window === 'undefined') {
    return DEV_PORTAL_URLS
  }

  return isProductionHost(window.location.hostname)
    ? PROD_PORTAL_URLS
    : DEV_PORTAL_URLS
}

export const PORTAL_URLS: Record<PortalProfile, string> = resolvePortalUrls()

export const PORTAL_LABELS: Record<PortalProfile, string> = {
  builder: 'Construtora',
  broker: 'Corretor',
  admin: 'Admin SaaS',
  public: 'Portal público',
}

export function resolveProfile(hostname: string): PortalProfile | null {
  return HOST_PROFILE[hostname] ?? null
}

export function isAuthenticatedProfile(profile: PortalProfile): profile is DashboardRole {
  return profile !== 'public'
}

export function isRoleAllowedOnProfile(role: string, profile: PortalProfile): boolean {
  if (!isAuthenticatedProfile(profile)) {
    return false
  }

  return role === profile
}
