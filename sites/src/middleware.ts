import { defineMiddleware } from 'astro:middleware'

export const onRequest = defineMiddleware((context, next) => {
  const forwardedHost = context.request.headers.get('x-forwarded-host')
  const host = (forwardedHost ?? context.request.headers.get('host') ?? '').split(',')[0]?.trim() ?? ''
  const hostname = host.split(':')[0]?.toLowerCase() ?? ''

  if (!hostname.startsWith('www.') || hostname.length <= 4) {
    return next()
  }

  const url = new URL(context.request.url)
  url.hostname = hostname.slice(4)

  const port = host.slice(hostname.length + 1)
  url.port = port === '80' || port === '443' ? '' : port

  const proto = context.request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  if (proto === 'http' || proto === 'https') {
    url.protocol = `${proto}:`
  }

  return context.redirect(url.toString(), 301)
})
