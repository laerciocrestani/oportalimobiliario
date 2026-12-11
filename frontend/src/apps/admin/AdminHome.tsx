import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { DashboardShell } from '@/components/layout/DashboardShell'
import { TenantImpersonateDialog } from '@/apps/admin/components/TenantImpersonateDialog'
import { adminApi, ApiRequestError, type Tenant } from '@/lib/api'

export function AdminHome() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [slug, setSlug] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [impersonateTenant, setImpersonateTenant] = useState<Tenant | null>(null)

  async function load() {
    try {
      const page = await adminApi.listTenants()
      setTenants(page.data)
      setError(null)
    } catch {
      setError('Faça login como admin para gerenciar tenants.')
    }
  }

  useEffect(() => {
    let cancelled = false

    void adminApi
      .listTenants()
      .then((page) => {
        if (cancelled) {
          return
        }

        setTenants(page.data)
        setError(null)
      })
      .catch(() => {
        if (!cancelled) {
          setError('Faça login como admin para gerenciar tenants.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()

    if (creating) {
      return
    }

    setCreating(true)
    setError(null)
    setNotice(null)

    try {
      await adminApi.createTenant({
        name,
        email,
        slug: slug || undefined,
        active: true,
      })
      setNotice(`A construtora foi criada. O link de acesso será enviado para ${email}.`)
      setName('')
      setEmail('')
      setSlug('')
      await load()
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.errors?.email?.[0] ?? err.errors?.name?.[0] ?? err.message)
        return
      }

      setError('Não foi possível criar a construtora.')
    } finally {
      setCreating(false)
    }
  }

  async function toggleActive(tenant: Tenant) {
    await adminApi.updateTenant(tenant.id, { active: !tenant.active })
    await load()
  }

  return (
    <DashboardShell role="admin" title="Tenants">
      <div className="space-y-8">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {notice && <p className="text-sm text-muted-foreground">{notice}</p>}

        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-2">
          <div className="min-w-[200px] flex-1 space-y-1">
            <Label htmlFor="tenant-name">Nome da construtora</Label>
            <input
              id="tenant-name"
              className="w-full rounded-md border border-input px-3 py-2 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={creating}
              required
            />
          </div>
          <div className="min-w-[220px] flex-1 space-y-1">
            <Label htmlFor="tenant-email">E-mail principal</Label>
            <input
              id="tenant-email"
              type="email"
              className="w-full rounded-md border border-input px-3 py-2 text-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={creating}
              required
            />
          </div>
          <div className="min-w-[160px] space-y-1">
            <Label htmlFor="tenant-slug">Slug (opcional)</Label>
            <input
              id="tenant-slug"
              className="w-full rounded-md border border-input px-3 py-2 text-sm"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              disabled={creating}
            />
          </div>
          <Button type="submit" disabled={creating}>
            {creating ? 'Criando...' : 'Criar tenant'}
          </Button>
        </form>

        <ul className="divide-y rounded-lg border">
          {tenants.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium">{t.name}</p>
                <p className="text-xs text-muted-foreground">{t.slug}</p>
                {t.primary_email ? (
                  <p className="text-xs text-muted-foreground">{t.primary_email}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/tenants/${t.id}/edit`}
                  className="inline-flex h-7 items-center justify-center rounded-[min(var(--radius-md),12px)] border border-border bg-background px-2.5 text-[0.8rem] font-medium hover:bg-muted"
                >
                  Editar
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!t.active}
                  onClick={() => setImpersonateTenant(t)}
                >
                  Acessar como construtora
                </Button>
                <Button variant="outline" size="sm" onClick={() => void toggleActive(t)}>
                  {t.active ? 'Desativar' : 'Ativar'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <TenantImpersonateDialog
        tenant={impersonateTenant}
        open={impersonateTenant !== null}
        onOpenChange={(open) => {
          if (!open) {
            setImpersonateTenant(null)
          }
        }}
      />
    </DashboardShell>
  )
}
