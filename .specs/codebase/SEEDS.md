# Seeds — dados de desenvolvimento

Checklist manual com smoke tests: [`docs/DEV_ACCESS.md`](../../docs/DEV_ACCESS.md).  
**Senha padrão de todos os usuários demo:** `password`

## Popular banco local

```bash
docker compose exec backend php artisan migrate
docker compose exec backend php artisan db:seed
```

**Não usar** `migrate:fresh` sem pedido explícito — apaga todos os dados locais.

Ordem de execução (`DatabaseSeeder`):

```
TenantSeeder → RolePermissionSeeder → UserSeeder → InccIndexSeeder → AmenitySeeder → BuildingSeeder
→ DationSeeder → WizardBuildingSeeder → TowerSeeder → UnitSeeder → BuildingMediaSeeder → BrokerInviteSeeder → BrokerTenantSeeder
→ UnitAccessSeeder → BuildingAccessSeeder → ReservationSeeder → ContractTemplateSeeder → ProposalTemplateSeeder
```

---

## Tenants

| Slug | Nome | Uso |
|------|------|-----|
| `construtora-alpha` | Construtora Alpha | Tenant principal de demo |
| `construtora-beta` | Construtora Beta | Segundo tenant (isolamento) |
| `system` | System | Tenant interno (roles admin/broker Spatie) |

---

## Usuários

| Email | Role | Tenant | Permissões builder | Portal |
|-------|------|--------|-------------------|--------|
| `admin@oportalimobiliario.com.br` | `admin` | — | — | `admin.localhost:5173` |
| `construtora@alpha.demo` | `builder` | alpha | **todas** (`BuilderPermissions::all()`) | `construtora.localhost:5173` |
| `comercial@alpha.demo` | `builder` | alpha | `buildings.view`, `invites.send` | construtora |
| `supervisor@alpha.demo` | `builder` | alpha | `buildings.view`, `units.update_status`, `reservations.cancel`, `reservations.witness` | construtora |
| `alcindoalpha@pidia.com.br` | `builder` | alpha | `buildings.view`, `reservations.cancel` — signatário da proposta e do contrato | construtora |
| `amaliaabrantes@pidia.com.br` | `builder` | alpha | `reservations.witness` — testemunha 1 | construtora |
| `ericasoldi@pidia.com.br` | `builder` | alpha | `reservations.witness` — testemunha 2 | construtora |
| `construtora@beta.demo` | `builder` | beta | **todas** | construtora |
| `corretor@demo.com` | `broker` | — | — (acesso via `building_access` / `unit_access`) | `corretor.localhost:5173` |

### Cenários de permissão

- **comercial@alpha.demo** — vê empreendimentos e envia convites; não gerencia unidades nem cancela reservas; **não** tem `audit.view`.
- **supervisor@alpha.demo** — altera status de unidades, cancela reservas e pode ser testemunha (funções combináveis); não gerencia equipe nem empreendimentos; **não** tem `audit.view`.
- **construtora@alpha.demo** — `BuilderPermissions::all()` inclui `audit.view` (auditar atividade da equipe).
- **construtora@beta.demo** — usar para testar **isolamento de tenant** (não deve ver dados da alpha).

---

## Dados de domínio (após seed completo)

| Seeder | O que cria |
|--------|------------|
| `InccIndexSeeder` | Índice INCC-M global (fev–jul/2026, valores demo, `source=manual`) |
| `AmenitySeeder` | Catálogo fechado de adicionais (água quente, piscina, academia, etc.) |
| `BuildingSeeder` | Empreendimentos por tenant (publicados e rascunho) — fluxo legado |
| `DationSeeder` | Uma dação de exemplo no tenant Alpha: casa em Santo Antão, Bento Gonçalves/RS, rascunho, sem unidade |
| `WizardBuildingSeeder` | **Residencial Bosque** (`residencial-bosque`), categoria mista, via `BuildingStructureService` + `BuildingUnitGridService`: hall no `0`, sem andar `1`, lojas `101`/`102`, vaga `V01`, apartamentos `201`/`301`, publicado |
| `TowerSeeder` | Torres vinculadas aos buildings (pula Bosque / wizard concluído) |
| `UnitSeeder` | Unidades com status variados; preenche `price_base` e `price_competence` para o cálculo INCC-M (pula Bosque); hall no `0`; **por torre** cria subsolo `kind=garage` com vagas `S1-01`/`S1-02` |
| `BuildingMediaSeeder` | Mídias de capa e galeria |
| `BrokerInviteSeeder` | Convites pendentes/aceitos |
| `BuildingAccessSeeder` | Acesso do corretor demo a empreendimentos |
| `UnitAccessSeeder` | Acesso legado por unidade |
| `BrokerTenantSeeder` | Vínculo corretor ↔ tenant após aceite |
| `ReservationSeeder` | Reservas confirmadas + **1 vaga de garagem** atrelada por reserva (quando houver); inclui Bosque `101`+`S1-01` |
| `ContractTemplateSeeder` | Modelo **Compra e venda padrão** no tenant Alpha |
| `ProposalTemplateSeeder` | Modelo **Proposta comercial padrão** no tenant Alpha |

### Residencial Bosque (caminho do wizard)

Slug `residencial-bosque`, tenant Alpha, **publicado**. Não passa por `TowerSeeder`/`UnitSeeder`.

| Campo | Valor demo |
|-------|------------|
| Endereço | Av. Paulista, 1578 — Bela Vista, São Paulo/SP, CEP `01310100` |
| Defaults | forro gesso, esquadria alumínio, piso porcelanato, solar norte, sol manhã |
| Adicionais do prédio | piscina, academia, água quente |
| Estrutura | Torre A, `reference_floor=2`: subsolo `-1` garagem, hall `0`, andares `2` e `3` residenciais. Sem andar `1` |
| Unidades | Vagas `S1-01`/`S1-02`; lojas `101`/`102` e vaga `V01` no hall; aptos `201`/`202` e `301`/`302` (exceção no 3); competência `2026-02-01` |
| Garagem | Estoque do hall aponta para o subsolo. A loja `101` nasce com `S1-01` presa |
| Extra 301 | adicional `closet` (união com os do prédio); andar 3 `customized=true` |
| Corretor demo | acesso a 101, 201, 301 e vaga `S1-01` |
| Reserva demo | `101` reservada com vaga `S1-01` atrelada (`ReservationSeeder`) |

### Garagens nos empreendimentos legado

Cada torre dos buildings **não-wizard** recebe andar `-1` (`kind=garage`) com vagas `S1-01` (R$ 45.000) e `S1-02` (R$ 48.000), competência `2026-02-01`. Códigos `G-*` no Parque das Flores continuam sendo garden (não vaga).

Re-seed é idempotente: se `published` ou `wizard_completed_at` já existem, o seeder não regrava a estrutura (409 no serviço).

---

## Login via API (debug)

```bash
curl -s -X POST http://api.localhost:8011/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"construtora@alpha.demo","password":"password"}'
```

Token retornado → header `Authorization: Bearer <token>` nas rotas autenticadas.

---

## Testes automatizados

Testes usam **SQLite em memória** (`backend/.env.testing`), não o Postgres de dev.  
Factories criam dados isolados; não dependem destes seeds.

```bash
docker compose exec backend php artisan test --compact
```
