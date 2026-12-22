# Frontend — rotas, portais e convenções

## Detecção de perfil

`frontend/src/lib/profile.ts` mapeia hostname → profile key:

| Hostname (dev) | Profile | Autenticado |
|----------------|---------|-------------|
| `construtora.localhost` | `builder` | sim |
| `corretor.localhost` | `broker` | sim |
| `admin.localhost` | `admin` | sim |
| `localhost` | — | redireciona para o portal público em `:4321` |
| `www.localhost` | — | redireciona para o mesmo caminho sem `www` |

Bootstrap em `App.tsx`: escolhe `AuthenticatedPortal`, `PublicPortal` ou `UnknownHostPortal`.

## Rotas por portal

Definidas em `frontend/src/App.tsx`.

### Builder (`construtora.localhost`)

| Rota | Página | API principal |
|------|--------|---------------|
| `/login` | `LoginPage` | `authApi.login` |
| `/` | `BuilderHome` | `builderApi.listBuildings`, `listReservations`, `listDations`, `listPendingBrokers` |
| `/buildings` | `BuildingsPage` | `builderApi.getBuildings` |
| `/buildings/new` | `BuildingWizardPage` | `builderApi.createBuilding`, `lookupCep` |
| `/buildings/new/house` | `HousePage` | `builderApi.createBuilding`, `replaceHouse` |
| `/buildings/:id/house` | `HousePage` | `builderApi.getHouse`, `replaceHouse` |
| `/buildings/:id/wizard` | `BuildingWizardPage` | `builderApi.getBuilding` / `updateBuilding` / `replaceBuildingStructure` / `replaceBuildingUnitGrid` / `generateBuildingDescription` |
| `/buildings/:id` | `BuildingDetailPage` | `builderApi.getBuilding` |
| `/buildings/:id/edit` | `BuildingEditPage` | `builderApi.updateBuilding` |
| `/team` | `TeamPage` | `builderApi.*` team |
| `/invites` | `InvitesPage` | `builderApi.*` invites |
| `/reservations` | `ReservationsPage` | `builderApi.listReservations` / `pendingActionsCount` / `moveReservationKanban` |
| `/contracts` | `ContractsPage` | `builderApi.listContractTemplates` / `issueContract` |
| `/dations` | `DationsPage` | `GET /api/builder/dations` |
| `/dations/new` | `DationFormPage` | `POST /api/builder/dations` |
| `/dations/:id` | `DationFormPage` | `GET` / `PATCH /api/builder/dations/{id}` |
| `/activity` | `ActivityPage` | `builderApi.listActivity` / `listActivityMembers` |
| `/auth/impersonate` | `ImpersonatePage` | `authApi.exchangeImpersonation` |
| `/setup/:token` | `TenantAdminSetupPage` | `builderApi.previewTenantAdminSetup` / `acceptTenantAdminSetup` |

### Broker (`corretor.localhost`)

| Rota | Página | API principal |
|------|--------|---------------|
| `/login` | `LoginPage` | `authApi.login` |
| `/` | `BrokerOverviewPage` | — |
| `/buildings` | `BrokerBuildingsPage` | `brokerApi.getUnits` |
| `/clients` | `BrokerClientsPage` | `brokerApi.getClients` |
| `/reservations` | `BrokerReservationsPage` | `brokerApi.listReservations` / `pendingActionsCount` / `moveReservationKanban` |
| `/invite/:token` | `InviteAcceptPage` | `brokerApi.acceptInvite` |
| `/activity` | `ActivityPage` | `brokerApi.listActivity` |

### Admin (`admin.localhost`)

| Rota | Página | API principal |
|------|--------|---------------|
| `/login` | `LoginPage` | `authApi.login` |
| `/` | `AdminHome` | — |
| `/tenants` | `TenantsPage` | `adminApi.listTenants` / `createTenant` |
| `/tenants/:id/edit` | `TenantEditPage` | `adminApi.updateTenant` |
| `/incc` | `InccIndicesPage` | `adminApi.listInccIndices` / `createInccIndex` / `updateInccIndex` / `getInccHint` |
| `/amenities` | `AmenitiesPage` | `adminApi.listAmenities` / `createAmenity` / `updateAmenity` |
| `/activity` | `ActivityPage` | `adminApi.listActivity` / `exportActivity` |

### Público (`www.localhost`)

| Rota | Página | API principal |
|------|--------|---------------|
| `/` | `PublicHome` (SPA legado) | `publicApi.listBuildings` / `getBuilding` |
| `/` + `/empreendimentos/:slug` | portal `sites/` (Astro SSR, `:4321`) | `GET /api/public/buildings` |
| `/construtoras` + `/construtoras/:slug` | portal `sites/` (Astro SSR, `:4321`) | `GET /api/public/builders` |

O portal público de produção é `sites/` (`localhost:4321`). `www` redireciona para o host sem `www`.

## Navegação (sidebar)

Config estática em `frontend/src/config/dashboard-nav.tsx`.  
Shells que consomem:

- `apps/builder/components/BuilderDashboardShell.tsx`
- `apps/broker/components/BrokerDashboardShell.tsx`
- `components/layout/DashboardShell.tsx` (admin)

Badges dinâmicos (`pending-actions-count`, inclui reply) injetados nos shells via `use-reservation-nav-badge.ts`, não no `dashboard-nav.tsx`. No card do Kanban: badge numérico `unread_messages_count` (mensagens) **independente** do CTA de fila (`waiting_on` / `resolveKanbanCardCta`). Após proposta o CTA da vez é o **verbo** (`Devolver`, `Anexar`, `Emitir`, `Assinar`…); o outro lado lê “Aguardando corretor/construtora/testemunha” (`waiting_on` inclui `witness`). Diálogo só no modal de andamento (`ReservationProgressDialog` + `ReservationChatPanel`); kebab do card não abre dialog paralelo de mensagens. Board: `ReservationKanbanBoard` (7 colunas; drag chama `PATCH .../kanban`).

Item **Atividade** (`/activity`) existe nos três portais autenticados. No builder o item é visível para qualquer usuário logado (próprio log); o seletor de membro exige `audit.view`.

Item **Dações** (`/dations`) existe só no portal da construtora e só com `dations.manage`. As rotas do módulo são `/dations`, `/dations/new` e `/dations/:id`. Corretor, visitante e admin não têm tela nem rota de dação.

## Cliente HTTP

`frontend/src/lib/api.ts` — **único ponto** de chamadas API:

| Export | Perfil | Prefixo |
|--------|--------|---------|
| `authApi` | todos autenticados | `/api/auth/*` |
| `builderApi` | builder | `/api/builder/*` |
| `brokerApi` | broker | `/api/broker/*` |
| `adminApi` | admin | `/api/admin/*` |
| `publicApi` | público | `/api/public/*` |

- Base URL: `VITE_API_URL` (default `http://api.localhost:8011/api`)
- Token: `localStorage` key `opim_token` (isolado por origin/subdomínio)
- Tipos TS (`Building`, `Unit`, `Reservation`, etc.) definidos neste arquivo

## Auth guard

`components/auth/ProfileGuard.tsx`:

1. Redireciona para `/login` se sem token.
2. Valida `user.role === profile` do host (ex.: broker em `corretor.localhost`).

## Estrutura de apps

```
frontend/src/apps/
├── auth/       # Login, impersonate, portal guide
├── builder/    # Portal construtora
├── broker/     # Portal corretor
├── admin/      # Admin SaaS
└── public/     # Portal público
```

Componentes compartilhados: `frontend/src/components/` (ui shadcn + auth + layout).

## Convenções FE

- TypeScript strict; testes em `*.test.tsx` ao lado do componente
- shadcn: adicionar via CLI dentro do container (`docker compose exec frontend ...`)
- Não usar `fetch` direto — sempre `*Api` de `lib/api.ts`
- Permissões builder: `use-builder-permissions.ts` + `lib/builder-permissions.ts`

## Testes

```bash
docker compose exec frontend pnpm test
```

Cobertura mínima: login, guards, fluxos com interação (formulários, dialogs).
