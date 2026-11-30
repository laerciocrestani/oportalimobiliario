import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBuilderPermissions } from '@/apps/builder/hooks/use-builder-permissions'

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('useBuilderPermissions', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the signed-in user', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse({
            id: 1,
            name: 'Ana',
            email: 'ana@example.com',
            role: 'builder',
            tenant_id: 1,
            permissions: ['buildings.view'],
          }),
        ),
      ),
    )

    const { result } = renderHook(() => useBuilderPermissions())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.user?.name).toBe('Ana')
    expect(result.current.can('buildings.view')).toBe(true)
  })

  it('clears the user when fetchMe fails', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network'))))

    const { result } = renderHook(() => useBuilderPermissions())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.user).toBeNull()
  })

  it('does not update state after unmount', async () => {
    let rejectFetch: (error: Error) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((_, reject) => {
            rejectFetch = reject
          }),
      ),
    )

    const { result, unmount } = renderHook(() => useBuilderPermissions())
    unmount()
    rejectFetch(new Error('network'))
    await Promise.resolve()
    await Promise.resolve()

    expect(result.current.loading).toBe(true)
  })
})
