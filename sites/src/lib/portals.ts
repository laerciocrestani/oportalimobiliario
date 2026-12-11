type PortalKey = 'builder' | 'broker' | 'admin'

const SUBDOMAIN: Record<PortalKey, string> = {
  builder: 'construtora',
  broker: 'corretor',
  admin: 'admin',
}

function apiLocation(): { local: boolean; scheme: string; apex: string } {
  const raw = import.meta.env.PUBLIC_API_BASE_URL || 'http://api.localhost:8011/api'

  try {
    const url = new URL(raw)
    const host = url.hostname
    const local =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'api.localhost' ||
      host === 'backend' ||
      host.endsWith('.localhost')
    const apex = host.startsWith('api.') ? host.slice(4) : host

    return { local, scheme: url.protocol.replace(':', ''), apex }
  } catch {
    return { local: true, scheme: 'http', apex: 'localhost' }
  }
}

export function portalOrigin(portal: PortalKey): string {
  const api = apiLocation()
  const subdomain = SUBDOMAIN[portal]

  if (api.local) {
    return `http://${subdomain}.localhost:5173`
  }

  return `${api.scheme}://${subdomain}.${api.apex}`
}

export const BROKER_ORIGIN = portalOrigin('broker')
export const BUILDER_ORIGIN = portalOrigin('builder')
export const BROKER_URL = `${BROKER_ORIGIN}/login`
export const BUILDER_URL = `${BUILDER_ORIGIN}/login`
