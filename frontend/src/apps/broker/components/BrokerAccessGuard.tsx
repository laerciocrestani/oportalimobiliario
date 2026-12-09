import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { brokerApi } from '@/lib/api'

type BrokerAccessGuardProps = {
  children: ReactNode
}

const unrestrictedPaths = ['/pending-approval', '/account-restricted']

export function BrokerAccessGuard({ children }: BrokerAccessGuardProps) {
  const location = useLocation()
  const unrestricted = unrestrictedPaths.includes(location.pathname)
  const [target, setTarget] = useState<string | null>(null)
  const [loading, setLoading] = useState(!unrestricted)
  const [previousPath, setPreviousPath] = useState(location.pathname)

  if (previousPath !== location.pathname) {
    setPreviousPath(location.pathname)
    setLoading(!unrestricted)
    setTarget(null)
  }

  useEffect(() => {
    if (unrestricted) {
      return
    }

    let cancelled = false

    void brokerApi
      .getProfile()
      .then((profile) => {
        if (cancelled) {
          return
        }

        if (profile.access_status === 'restricted') {
          setTarget('/account-restricted')
          return
        }

        if (profile.access_status === 'pending_only') {
          setTarget('/pending-approval')
          return
        }

        setTarget(null)
      })
      .catch(() => {
        if (!cancelled) {
          setTarget(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [location.pathname, unrestricted])

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Verificando acesso...
      </div>
    )
  }

  if (target !== null && location.pathname !== target) {
    return <Navigate to={target} replace />
  }

  return children
}
