import { useCallback, useEffect, useRef, useState } from 'react'
import { RESERVATION_BADGE_REFRESH_EVENT } from '@/lib/reservation-badge-events'
import { builderApi, brokerApi } from '@/lib/api'

export function useReservationNavBadge(profile: 'builder' | 'broker', enabled: boolean) {
  const [count, setCount] = useState(0)
  const [witnessScope, setWitnessScope] = useState(false)
  const requestId = useRef(0)
  const [previousEnabled, setPreviousEnabled] = useState(enabled)

  if (previousEnabled !== enabled) {
    setPreviousEnabled(enabled)

    if (!enabled) {
      setCount(0)
      setWitnessScope(false)
    }
  }

  const refresh = useCallback(async () => {
    const id = ++requestId.current

    if (!enabled) {
      setCount(0)
      setWitnessScope(false)
      return
    }

    try {
      const result =
        profile === 'builder'
          ? await builderApi.pendingActionsCount()
          : await brokerApi.pendingActionsCount()

      if (requestId.current !== id) {
        return
      }

      setCount(result.count)
      setWitnessScope(result.witness_scope)
    } catch {
      if (requestId.current !== id) {
        return
      }

      setCount(0)
      setWitnessScope(false)
    }
  }, [enabled, profile])

  useEffect(() => {
    if (!enabled) {
      return
    }

    const id = ++requestId.current
    let cancelled = false
    const request =
      profile === 'builder' ? builderApi.pendingActionsCount() : brokerApi.pendingActionsCount()

    void request
      .then((result) => {
        if (cancelled || requestId.current !== id) {
          return
        }

        setCount(result.count)
        setWitnessScope(result.witness_scope)
      })
      .catch(() => {
        if (cancelled || requestId.current !== id) {
          return
        }

        setCount(0)
        setWitnessScope(false)
      })

    return () => {
      cancelled = true
      requestId.current += 1
    }
  }, [enabled, profile])

  useEffect(() => {
    function handleRefresh() {
      void refresh()
    }

    window.addEventListener(RESERVATION_BADGE_REFRESH_EVENT, handleRefresh)

    return () => {
      window.removeEventListener(RESERVATION_BADGE_REFRESH_EVENT, handleRefresh)
    }
  }, [refresh])

  return { count, witnessScope, refresh }
}
