import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { GalleryVerticalEnd } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { builderApi, saveToken } from '@/lib/api'

export function TenantAdminSetupPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [tenantName, setTenantName] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(true)

  useEffect(() => {
    async function loadPreview() {
      try {
        const preview = await builderApi.previewTenantAdminSetup(token)
        setTenantName(preview.tenant_name)
        setName(preview.name)
        setEmail(preview.email)
        setStatus(preview.status)

        if (preview.status === 'accepted') {
          setError('Este acesso já foi ativado. Faça login para continuar.')
        }

        if (preview.status === 'expired') {
          setError('Este link expirou. Peça um novo acesso ao administrador da plataforma.')
        }
      } catch {
        setError('Link inválido ou expirado.')
      } finally {
        setPreviewLoading(false)
      }
    }

    if (token) {
      void loadPreview()
    }
  }, [token])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.')
      return
    }

    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.')
      return
    }

    setLoading(true)

    try {
      const result = await builderApi.acceptTenantAdminSetup({
        token,
        name,
        password,
      })
      saveToken(result.token)
      navigate('/')
    } catch {
      setError('Não foi possível criar a senha. O link pode ter expirado.')
    } finally {
      setLoading(false)
    }
  }

  const canSetPassword = !previewLoading && status === 'pending'

  return (
    <div className="flex min-h-svh flex-col items-center justify-center p-6">
      <div className="mb-6 flex items-center gap-2 font-medium">
        <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <GalleryVerticalEnd className="size-4" />
        </div>
        Oportalimobiliário
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Criar senha de acesso</CardTitle>
          <CardDescription>
            {previewLoading
              ? 'Carregando acesso...'
              : tenantName
                ? `Defina a senha do administrador da ${tenantName}.`
                : 'Acesso da construtora'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error ? <p className="mb-4 text-sm text-destructive">{error}</p> : null}

          {status === 'accepted' ? (
            <Button className="w-full" onClick={() => navigate('/login')}>
              Ir para login
            </Button>
          ) : canSetPassword ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Seu nome</Label>
                <input
                  id="name"
                  className="w-full rounded-md border border-input px-3 py-2 text-sm"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <input
                  id="email"
                  type="email"
                  className="w-full rounded-md border border-input bg-muted px-3 py-2 text-sm"
                  value={email}
                  readOnly
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <input
                  id="password"
                  type="password"
                  className="w-full rounded-md border border-input px-3 py-2 text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirmar senha</Label>
                <input
                  id="confirm-password"
                  type="password"
                  className="w-full rounded-md border border-input px-3 py-2 text-sm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Salvando...' : 'Criar senha e entrar'}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
