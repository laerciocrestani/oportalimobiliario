import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useReservationNavBadge } from '@/hooks/use-reservation-nav-badge'

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('useReservationNavBadge', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the pending action count', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ count: 3, witness_scope: true }))),
    )

    const { result } = renderHook(() => useReservationNavBadge('builder', true))

    await waitFor(() => expect(result.current.count).toBe(3))
    expect(result.current.witnessScope).toBe(true)
  })

  it('resets the count when a later request fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ count: 2, witness_scope: false }))
      .mockRejectedValueOnce(new Error('network'))
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useReservationNavBadge('builder', true))

    await waitFor(() => expect(result.current.count).toBe(2))
    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.count).toBe(0)
    expect(result.current.witnessScope).toBe(false)
  })

  it('does not apply a response that arrives after unmount', async () => {
    let resolveFetch: (response: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve
          }),
      ),
    )

    const { result, unmount } = renderHook(() => useReservationNavBadge('builder', true))
    unmount()
    resolveFetch(jsonResponse({ count: 4, witness_scope: true }))
    await Promise.resolve()
    await Promise.resolve()

    expect(result.current.count).toBe(0)
    expect(result.current.witnessScope).toBe(false)
  })
})
