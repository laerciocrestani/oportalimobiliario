import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminApi, ApiRequestError } from '@/lib/api'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://api.localhost:8011/api'

describe('adminApi.createTenant', () => {
  beforeEach(() => {
    localStorage.setItem('opim_token', 'test-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('posts JSON when the construtora has no logo', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: 3,
        name: 'Nova',
        slug: 'nova',
        primary_email: 'ana@nova.com',
        active: true,
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      adminApi.createTenant({
        name: 'Nova',
        email: 'ana@nova.com',
        active: true,
      }),
    ).resolves.toMatchObject({ id: 3, name: 'Nova' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`${API_URL}/admin/tenants`)
    expect(options.method).toBe('POST')
    expect(options.headers).toMatchObject({
      Accept: 'application/json',
      Authorization: 'Bearer test-token',
      'Content-Type': 'application/json',
    })
    expect(JSON.parse(String(options.body))).toEqual({
      name: 'Nova',
      email: 'ana@nova.com',
      active: true,
    })
  })

  it('posts FormData when the construtora includes a logo', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: 3,
        name: 'Nova',
        slug: 'nova',
        primary_email: 'ana@nova.com',
        logo_url: 'https://cdn.example/logo.png',
        active: true,
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const logo = new File(['logo'], 'logo.png', { type: 'image/png' })

    await adminApi.createTenant({
      name: 'Nova',
      email: 'ana@nova.com',
      active: true,
      logo,
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`${API_URL}/admin/tenants`)
    expect(options.method).toBe('POST')
    expect(options.body).toBeInstanceOf(FormData)
    expect(options.headers).toMatchObject({
      Accept: 'application/json',
      Authorization: 'Bearer test-token',
    })
    expect((options.headers as Record<string, string>)['Content-Type']).toBeUndefined()

    const formData = options.body as FormData
    expect(formData.get('name')).toBe('Nova')
    expect(formData.get('email')).toBe('ana@nova.com')
    expect(formData.get('active')).toBe('1')
    expect(formData.get('logo')).toBe(logo)
  })

  it('throws ApiRequestError with validation details from the FormData upload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          message: 'A logo deve ter no máximo 2 MB.',
          errors: { logo: ['A logo deve ter no máximo 2 MB.'] },
        }),
      }),
    )

    const logo = new File(['logo'], 'logo.png', { type: 'image/png' })

    await expect(
      adminApi.createTenant({
        name: 'Nova',
        email: 'ana@nova.com',
        logo,
      }),
    ).rejects.toEqual(
      expect.objectContaining({
        name: 'ApiRequestError',
        message: 'A logo deve ter no máximo 2 MB.',
        status: 422,
        errors: { logo: ['A logo deve ter no máximo 2 MB.'] },
      }),
    )

    await expect(
      adminApi.createTenant({
        name: 'Nova',
        email: 'ana@nova.com',
        logo,
      }),
    ).rejects.toBeInstanceOf(ApiRequestError)
  })
})
