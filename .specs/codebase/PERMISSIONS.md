# Permissions — matriz de autorização

## Roles globais (Spatie)

| Role | Escopo | Middleware |
|------|--------|------------|
| `admin` | Cross-tenant SaaS | `admin` |
| `builder` | Um `tenant_id` | `builder` + `tenant.from.user` + `tenant.ensure` |
| `broker` | Cross-tenant via acesso explícito | `broker` + `tenant.ensure.none` |

Roles seedadas em `RolePermissionSeeder`. Teams Spatie usam `tenant_id` (`SetPermissionsTeamId`).

---

## Permissions builder (granulares)

Definidas em `backend/app/Support/BuilderPermissions.php`.  
Labels PT em `BuilderPermissions::labels()`.

| Permission | Label (UI) | Libera |
|------------|------------|--------|
| `buildings.view` | Ver empreendimentos | Listar/ver buildings, torres, unidades |
| `buildings.manage` | Gerenciar empreendimentos e torres | CRUD buildings, torres, mídia |
| `units.manage` | Gerenciar unidades | CRUD unidades |
| `units.update_status` | Alterar status de unidades | PATCH status (`available`/`reserved`/`sold`) |
| `invites.send` | Convidar corretores | CRUD convites, reenvio |
| `access.manage` | Gerenciar acesso de corretores | `building_access` por corretor |
| `reservations.cancel` | Cancelar reservas | Listar/cancelar reservas, thread de mensagens (builder) |
| `reservations.witness` | Pode ser testemunha | Elegível no seletor de testemunhas da reserva. Assinar usa o **slot** atribuído, não esta permission. |
| `team.manage` | Gerenciar equipe | CRUD `/api/builder/team` |
| `contracts.manage` | Gerenciar contratos | CRUD modelos de contrato |
| `proposals.manage` | Gerenciar propostas | CRUD modelos de proposta |
| `dations.manage` | Gerir dações | Listar, ver, criar, editar, publicar, voltar para rascunho, excluir a ficha e a galeria. Sem ela a API responde 403 |
| `audit.view` | Auditar atividade da equipe | Ver log de outros builders do mesmo tenant |

### Policies que usam permissions

| Policy | Permission principal |
|--------|---------------------|
| `BuildingPolicy` | `buildings.view` / `buildings.manage` |
| `TowerPolicy` | `buildings.manage` |
| `UnitPolicy` | `units.manage` / `units.update_status` |
| `BuildingMediaPolicy` | `buildings.manage` |
| `BrokerInvitePolicy` | `invites.send` |
| `BuildingAccessPolicy` | `access.manage` |
| `ReservationPolicy` | `reservations.cancel` (gestor: listar/cancelar/Kanban); ownership (broker); testemunha atribuída (`view` / `viewTimeline` / `signAsWitness`) **pelo slot**, sem exigir `reservations.witness` na hora de assinar. Elegibilidade no seletor: `reservations.witness`. `moveKanban` = gestor ou dono da reserva |
| `TeamMemberPolicy` | `team.manage` |
| `ContractTemplatePolicy` | `contracts.manage` |
| `ProposalTemplatePolicy` | `proposals.manage` |
| `DationPolicy` | `dations.manage` |

Todas as policies builder usam `AuthorizesBuilderTenant` para validar mesmo `tenant_id`.

---

## Broker — sem permissions Spatie

Acesso a recursos via:

1. **`building_access`** — empreendimento liberado pela construtora.
2. **`unit_access`** — legado, unidade individual.
3. **Ownership** — reservas e mensagens onde `reservation.broker_id === user.id`.

Serviço central: `BrokerUnitAccessService.php`.

---

## Admin — sem permissions granulares

Acesso total a tenants via role `admin` + `EnsureAdmin` middleware.  
Impersonate: `POST /api/admin/tenants/{tenant}/impersonate`.

---

## Frontend

- `GET /api/auth/me` retorna `permissions: string[]` para builders.
- Hook: `apps/builder/hooks/use-builder-permissions.ts`
- Constantes espelhadas: `apps/builder/lib/builder-permissions.ts`
- Nav item **Reservas** (builder): visível com `reservations.cancel` **ou** `witness_scope` / pendências em `pending-actions-count` (testemunha escolhida na reserva)
- Nav item **Contratos**: visível apenas com `contracts.manage` (CRUD de modelos; emitir PDF na reserva usa `reservations.cancel`)
- Nav item **Dações**: visível apenas com `dations.manage` (ficha e galeria em `/dations`)
- Nav item **Propostas**: visível apenas com `proposals.manage` (CRUD de modelos; emitir PDF e aceitar na reserva usa `reservations.cancel`)
- Nav item **Equipe**: visível apenas com `team.manage`
- Nav item **Atividade** (`/activity`): visível a todo builder autenticado (próprio log); seletor de equipe só com `audit.view`

---

## Usuários demo (ver SEEDS.md)

| Usuário | Permissions |
|---------|-------------|
| `construtora@alpha.demo` | todas (13, inclui `audit.view`, `proposals.manage`, `dations.manage` e `reservations.witness`) |
| `comercial@alpha.demo` | `buildings.view`, `invites.send` (sem `audit.view`, `dations.manage` nem `reservations.witness`) |
| `supervisor@alpha.demo` | `buildings.view`, `units.update_status`, `reservations.cancel`, `reservations.witness` (sem `audit.view`) |

Use estes perfis para testar 403 sem adivinhar permissões.
