import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  BanknoteIcon,
  Building2Icon,
  BuildingIcon,
  ImageIcon,
  LoaderCircleIcon,
  PlusIcon,
  ReceiptIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from '@/components/ui/attachment'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DashboardShell } from '@/components/layout/DashboardShell'
import { TenantImpersonateDialog } from '@/apps/admin/components/TenantImpersonateDialog'
import { adminApi, ApiRequestError, type Tenant } from '@/lib/api'

const LOGO_ACCEPT = 'image/png,image/jpeg,image/webp'
const LOGO_MAX_BYTES = 2 * 1024 * 1024
const UNAVAILABLE = 'Ainda sem consolidado'

type StatusFilter = 'all' | 'active' | 'inactive'

function accountLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

function KpiCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string
  value: string
  detail: string
  icon: ReactNode
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardDescription>
          <h2 className="text-xs font-medium text-muted-foreground">{label}</h2>
        </CardDescription>
        <CardAction className="text-primary">{icon}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        <p className="text-sm text-muted-foreground tabular-nums">{detail}</p>
      </CardContent>
    </Card>
  )
}

function logoMeta(file: File): string {
  const extension = file.name.split('.').pop()?.toUpperCase() ?? 'IMG'
  const sizeKb = Math.max(1, Math.round(file.size / 1024))
  const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`

  return `${extension} · ${sizeLabel}`
}

function logoValidationMessage(file: File): string | null {
  if (!LOGO_ACCEPT.split(',').includes(file.type)) {
    return 'Envie uma imagem PNG, JPG ou WebP.'
  }

  if (file.size > LOGO_MAX_BYTES) {
    return 'A logo deve ter no máximo 2 MB.'
  }

  return null
}

export function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [logo, setLogo] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [impersonateTenant, setImpersonateTenant] = useState<Tenant | null>(null)

  async function load() {
    try {
      const page = await adminApi.listTenants({ per_page: 100 })
      setTenants(page.data)
      setError(null)
    } catch {
      setError('Faça login como admin para gerenciar construtoras.')
    } finally {
      setLoaded(true)
    }
  }

  useEffect(() => {
    let cancelled = false

    void adminApi
      .listTenants({ per_page: 100 })
      .then((page) => {
        if (cancelled) {
          return
        }

        setTenants(page.data)
        setError(null)
      })
      .catch(() => {
        if (!cancelled) {
          setError('Faça login como admin para gerenciar construtoras.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoaded(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      if (logoPreview && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(logoPreview)
      }
    }
  }, [logoPreview])

  function resetForm() {
    setName('')
    setEmail('')
    setLogo(null)
    setLogoPreview(null)
    setLogoError(null)
    setFormError(null)
  }

  function handleLogoChange(file: File | null) {
    const validationMessage = file ? logoValidationMessage(file) : null
    setLogo(file)
    setLogoError(validationMessage)
    setLogoPreview(
      file && validationMessage === null && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : null,
    )
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()

    if (creating) {
      return
    }

    setCreating(true)
    setFormError(null)
    setNotice(null)

    try {
      await adminApi.createTenant({
        name,
        email,
        active: true,
        ...(logo && logoError === null ? { logo } : {}),
      })
      setNotice(`A construtora foi criada. O link de acesso será enviado para ${email}.`)
      resetForm()
      setCreateOpen(false)
      await load()
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormError(err.errors?.email?.[0] ?? err.errors?.name?.[0] ?? err.errors?.logo?.[0] ?? err.message)
        return
      }

      setFormError('Não foi possível criar a construtora.')
    } finally {
      setCreating(false)
    }
  }

  async function toggleActive(tenant: Tenant) {
    await adminApi.updateTenant(tenant.id, { active: !tenant.active })
    await load()
  }

  const activeCount = tenants.filter((tenant) => tenant.active).length
  const inactiveCount = tenants.length - activeCount
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR')
  const visibleTenants = tenants
    .filter((tenant) => {
      if (status === 'active' && !tenant.active) {
        return false
      }

      if (status === 'inactive' && tenant.active) {
        return false
      }

      if (normalizedQuery === '') {
        return true
      }

      return [tenant.name, tenant.slug, tenant.primary_email]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLocaleLowerCase('pt-BR').includes(normalizedQuery))
    })
    .toSorted((left, right) => left.name.localeCompare(right.name, 'pt-BR'))
  const activeShare = tenants.length === 0 ? 0 : Math.round((activeCount / tenants.length) * 100)
  const inactiveShare = tenants.length === 0 ? 0 : 100 - activeShare

  return (
    <DashboardShell
      role="admin"
      title="Gestão de Construtoras e Assinaturas"
      actions={
        <Button onClick={() => setCreateOpen(true)}>
          <PlusIcon />
          Nova construtora
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {notice ? <p className="text-sm text-muted-foreground">{notice}</p> : null}

        <section aria-label="Indicadores de assinaturas" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Contas ativas"
            value={loaded ? String(activeCount) : '…'}
            detail={loaded ? accountLabel(inactiveCount, 'inativa', 'inativas') : 'Carregando...'}
            icon={<Building2Icon />}
          />
          <KpiCard label="MRR de assinaturas" value="—" detail={UNAVAILABLE} icon={<BanknoteIcon />} />
          <KpiCard label="Faturas pendentes" value="—" detail={UNAVAILABLE} icon={<ReceiptIcon />} />
          <KpiCard label="Empreendimentos liberados" value="—" detail={UNAVAILABLE} icon={<BuildingIcon />} />
        </section>

        <section aria-label="Distribuição de planos e pendências" className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Base de contas</CardTitle>
              <CardDescription>Contas ativas e inativas. Planos e receita recorrente ainda não são consolidados.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">Ativas</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {accountLabel(activeCount, 'conta', 'contas')}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${activeShare}%` }} />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">Inativas</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {accountLabel(inactiveCount, 'conta', 'contas')}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-chart-2" style={{ width: `${inactiveShare}%` }} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Aprovações e cobranças</CardTitle>
              <CardDescription>Faturas, planos e liberações de contrato ainda não estão disponíveis.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{UNAVAILABLE}.</p>
            </CardContent>
          </Card>
        </section>

        <section aria-label="Lista de construtoras e assinaturas" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-medium">Construtoras e assinaturas</h2>
              <span className="text-xs text-muted-foreground tabular-nums">
                {accountLabel(visibleTenants.length, 'registro', 'registros')}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  aria-label="Buscar construtora"
                  placeholder="Buscar construtora ou e-mail"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="w-64 pl-8"
                />
              </div>
              <select
                aria-label="Filtrar por status"
                value={status}
                onChange={(event) => setStatus(event.target.value as StatusFilter)}
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="all">Todos os status</option>
                <option value="active">Ativas</option>
                <option value="inactive">Inativas</option>
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead aria-sort="ascending">Construtora</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleTenants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">
                      {loaded ? 'Nenhuma construtora encontrada.' : 'Carregando...'}
                    </TableCell>
                  </TableRow>
                ) : (
                  visibleTenants.map((tenant) => (
                    <TableRow key={tenant.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {tenant.logo_url ? (
                            <img src={tenant.logo_url} alt="" className="size-8 rounded-md border object-contain" />
                          ) : null}
                          <div className="flex flex-col">
                            <span className="font-medium">{tenant.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {tenant.primary_email ?? tenant.slug}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={tenant.active ? 'default' : 'outline'}>
                          {tenant.active ? 'Ativa' : 'Inativa'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            nativeButton={false}
                            render={<Link to={`/tenants/${tenant.id}/edit`} />}
                          >
                            Gerenciar
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!tenant.active}
                            onClick={() => setImpersonateTenant(tenant)}
                          >
                            Acessar como construtora
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => void toggleActive(tenant)}>
                            {tenant.active ? 'Desativar' : 'Ativar'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open)
          if (!open && !creating) {
            setFormError(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova construtora</DialogTitle>
            <DialogDescription>O link de acesso será enviado para o e-mail principal.</DialogDescription>
          </DialogHeader>
          <form id="create-tenant-form" onSubmit={(event) => void handleCreate(event)}>
            <DialogBody>
              <div className="space-y-2">
                <Label htmlFor="tenant-name">Nome da construtora</Label>
                <Input
                  id="tenant-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={creating}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tenant-email">E-mail principal</Label>
                <Input
                  id="tenant-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={creating}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="tenant-logo">Logo</Label>
                <input
                  ref={logoInputRef}
                  id="tenant-logo"
                  type="file"
                  accept={LOGO_ACCEPT}
                  className="sr-only"
                  disabled={creating}
                  onChange={(event) => {
                    handleLogoChange(event.target.files?.[0] ?? null)
                    event.target.value = ''
                  }}
                />
                {logo ? (
                  <Attachment state={creating ? 'uploading' : logoError ? 'error' : 'done'} className="w-full">
                    <AttachmentMedia
                      variant={logoPreview ? 'image' : 'icon'}
                      className="size-16 [&_img]:object-contain"
                    >
                      {creating ? (
                        <LoaderCircleIcon className="animate-spin" data-slot="spinner" />
                      ) : logoPreview ? (
                        <img src={logoPreview} alt={logo.name} />
                      ) : (
                        <ImageIcon />
                      )}
                    </AttachmentMedia>
                    <AttachmentContent>
                      <AttachmentTitle>{logo.name}</AttachmentTitle>
                      <AttachmentDescription>
                        {logoError ?? (creating ? 'Enviando...' : `${logoMeta(logo)} · pronta para envio`)}
                      </AttachmentDescription>
                    </AttachmentContent>
                    <AttachmentActions>
                      <AttachmentAction
                        aria-label={`Remover ${logo.name}`}
                        disabled={creating}
                        onClick={() => handleLogoChange(null)}
                      >
                        <XIcon />
                      </AttachmentAction>
                    </AttachmentActions>
                    <AttachmentTrigger
                      aria-label={`Trocar ${logo.name}`}
                      disabled={creating}
                      onClick={() => logoInputRef.current?.click()}
                    />
                  </Attachment>
                ) : (
                  <Attachment state="idle" className="w-full">
                    <AttachmentMedia>
                      <ImageIcon />
                    </AttachmentMedia>
                    <AttachmentContent>
                      <AttachmentTitle>Selecionar logo</AttachmentTitle>
                      <AttachmentDescription>PNG, JPG ou WebP, até 2 MB</AttachmentDescription>
                    </AttachmentContent>
                    <AttachmentTrigger
                      aria-label="Selecionar logo"
                      disabled={creating}
                      onClick={() => logoInputRef.current?.click()}
                    />
                  </Attachment>
                )}
              </div>
              {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
            </DialogBody>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={creating} onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="create-tenant-form" disabled={creating}>
              {creating ? 'Criando...' : 'Criar construtora'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
