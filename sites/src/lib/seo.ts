export type SeoMeta = {
  title: string
  description: string
  canonical: string
  ogType: string
  ogImage?: string
  jsonLd?: Record<string, unknown> | Record<string, unknown>[]
}

export function siteBaseUrl(requestUrl?: URL): string {
  const configured = import.meta.env.PUBLIC_SITE_URL ?? 'http://localhost:4321'

  if (requestUrl) {
    return `${requestUrl.protocol}//${requestUrl.host}`
  }

  return configured.replace(/\/$/, '')
}
