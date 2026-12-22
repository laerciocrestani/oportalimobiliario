import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { GalleryVerticalEnd } from 'lucide-react'
import { exchangeImpersonationCode, saveToken, type LoginResponse } from '@/lib/api'

const pendingExchanges = new Map<string, Promise<LoginResponse>>()

function exchangeOnce(code: string): Promise<LoginResponse> {
  const pending = pendingExchanges.get(code)

  if (pending) {
    return pending
  }

  const request = exchangeImpersonationCode(code).catch((error: unknown) => {
    pendingExchanges.delete(code)
    throw error
  })

  pendingExchanges.set(code, request)

  return request
}

export function clearPendingImpersonationExchanges(): void {
  pendingExchanges.clear()
}

export function ImpersonatePage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const code = searchParams.get('code')
  const [exchangeError, setExchangeError] = useState<string | null>(null)
  const error = code ? exchangeError : 'Link de acesso inválido.'

  useEffect(() => {
    if (!code) {
      return
    }

    let cancelled = false

    void exchangeOnce(code)
      .then((result) => {
        if (cancelled) {
          return
        }

        saveToken(result.token)
        navigate('/', { replace: true })
      })
      .catch(() => {
        if (!cancelled) {
          setExchangeError('Não foi possível validar o acesso. O link pode ter expirado.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [code, navigate])

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
      <div className="flex items-center gap-2 font-medium">
        <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <GalleryVerticalEnd className="size-4" />
        </div>
        Oportalimobiliário
      </div>

      {error ? (
        <div className="max-w-sm space-y-4 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <Link
            to="/login"
            className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground"
          >
            Ir para login
          </Link>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Entrando no portal construtora...</p>
      )}
    </div>
  )
}
