import { useEffect, useState } from 'react'
import { ExternalLinkIcon, SearchIcon } from 'lucide-react'
import {
  BUILDER_PERMISSIONS,
  builderPermissionLabels,
  type BuilderPermission,
} from '@/apps/builder/lib/builder-permissions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { adminApi, type Tenant, type TenantBuilderUser } from '@/lib/api'

type TenantImpersonateDialogProps = {
  tenant: Tenant | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

const permissionSet = new Set<string>(BUILDER_PERMISSIONS)

function permissionLabel(permission: string): string {
  if (permissionSet.has(permission)) {
    return builderPermissionLabels[permission as BuilderPermission]
  }

  return permission
}

function activePermissionCount(permissions: string[]): number {
  return permissions.filter((permission) => permissionSet.has(permission)).length
}

function levelLabel(permissions: string[]): { text: string; complete: boolean } {
  const total = BUILDER_PERMISSIONS.length
  const active = activePermissionCount(permissions)

  return {
    text: active === total ? `${active}/${total} total` : `${active}/${total} ativas`,
    complete: active === total,
  }
}

function byAccess(left: TenantBuilderUser, right: TenantBuilderUser): number {
  const difference = activePermissionCount(right.permissions) - activePermissionCount(left.permissions)

  if (difference !== 0) {
    return difference
  }

  return left.name.localeCompare(right.name, 'pt-BR')
}

function teamCountLabel(count: number): string {
  return count === 1 ? '1 usuário na equipe' : `${count} usuários na equipe`
}

export function TenantImpersonateDialog({ tenant, open, onOpenChange }: TenantImpersonateDialogProps) {
  const [users, setUsers] = useState<TenantBuilderUser[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string>('')
  const [query, setQuery] = useState('')
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !tenant) {
      return
    }

    const currentTenant = tenant

    async function loadUsers() {
      setLoadingUsers(true)
      setError(null)
      setQuery('')
      setSelectedUserId('')

      try {
        const members = (await adminApi.listTenantUsers(currentTenant.id)).toSorted(byAccess)
        setUsers(members)
        const first = members[0]
        if (first) {
          setSelectedUserId(String(first.id))
        }
      } catch {
        setError('Não foi possível carregar a equipe desta construtora.')
        setUsers([])
      } finally {
        setLoadingUsers(false)
      }
    }

    void loadUsers()
  }, [open, tenant])

  async function handleConfirm() {
    if (!tenant || !selectedUserId) {
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const result = await adminApi.impersonateTenant(tenant.id, Number(selectedUserId))
      window.open(result.redirect_url, '_blank', 'noopener,noreferrer')
      onOpenChange(false)
    } catch {
      setError('Não foi possível iniciar o acesso. Verifique se a construtora está ativa.')
    } finally {
      setSubmitting(false)
    }
  }

  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR')
  const visibleUsers = users.filter((member) => {
    if (normalizedQuery === '') {
      return true
    }

    return [member.name, member.email].some((value) =>
      value.toLocaleLowerCase('pt-BR').includes(normalizedQuery),
    )
  })
  const selectedUser = users.find((member) => String(member.id) === selectedUserId) ?? null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Acessar como construtora</DialogTitle>
          <DialogDescription>
            {tenant
              ? `Escolha um usuário da equipe de ${tenant.name} para abrir o portal construtora em uma nova aba.`
              : 'Selecione um usuário para continuar.'}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="pt-1.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Buscar usuário por nome ou e-mail"
                placeholder="Buscar usuário por nome ou e-mail"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="pl-8"
                disabled={loadingUsers}
              />
            </div>
            <span className="text-sm text-muted-foreground tabular-nums">
              {loadingUsers ? 'Carregando equipe...' : teamCountLabel(visibleUsers.length)}
            </span>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          {!loadingUsers && users.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Esta construtora ainda não possui usuários. Crie a equipe pelo portal construtora antes de simular o
              acesso.
            </p>
          ) : null}

          {!loadingUsers && users.length > 0 ? (
            <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <span className="sr-only">Selecionar</span>
                    </TableHead>
                    <TableHead className="w-64">Usuário</TableHead>
                    <TableHead className="w-36">Nível</TableHead>
                    <TableHead>Permissões no portal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-muted-foreground">
                        Nenhum usuário encontrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleUsers.map((member) => {
                      const selected = String(member.id) === selectedUserId
                      const level = levelLabel(member.permissions)

                      return (
                        <TableRow
                          key={member.id}
                          data-state={selected ? 'selected' : undefined}
                          className="cursor-pointer"
                          onClick={() => setSelectedUserId(String(member.id))}
                        >
                          <TableCell className="align-top">
                            <input
                              type="radio"
                              name="impersonate-user"
                              value={member.id}
                              checked={selected}
                              aria-label={`Selecionar ${member.name}`}
                              className="mt-0.5 accent-primary"
                              onChange={() => setSelectedUserId(String(member.id))}
                            />
                          </TableCell>
                          <TableCell className="align-top">
                            <div className="flex flex-col">
                              <span className="font-medium">{member.name}</span>
                              <span className="text-xs text-muted-foreground">{member.email}</span>
                            </div>
                          </TableCell>
                          <TableCell className="align-top">
                            <Badge variant={level.complete ? 'default' : 'outline'}>{level.text}</Badge>
                          </TableCell>
                          <TableCell className="align-top">
                            <div className="flex flex-wrap gap-1">
                              {member.permissions.length === 0 ? (
                                <span className="text-xs text-muted-foreground">Nenhuma permissão</span>
                              ) : (
                                member.permissions.map((permission) => (
                                  <span
                                    key={permission}
                                    className="rounded-sm border border-border px-2 py-0.5 text-xs"
                                  >
                                    {permissionLabel(permission)}
                                  </span>
                                ))
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </DialogBody>

        <DialogFooter className="sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Selecionado:{' '}
            <span className="text-foreground">
              {selectedUser ? `${selectedUser.name} (${selectedUser.email})` : 'ninguém'}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancelar
            </Button>
            <Button onClick={() => void handleConfirm()} disabled={submitting || !selectedUserId}>
              <ExternalLinkIcon />
              {submitting ? 'Abrindo...' : 'Abrir portal construtora'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
