# building-floor-structure Tasks

**Design**: `.specs/features/building-floor-structure/design.md`
**Status**: Done

Backend antes do frontend que grava na API. 1 commit por task. Comando sempre via Docker.

`TESTING.md` não tem matriz de paralelismo. Pest no mesmo container fica sequencial. A única task `[P]` é o mapa puro no frontend, porque não divide arquivo nem banco com o backend.

## Execution Plan

```mermaid
graph TD
    T1[T1 Regras PHP] --> T2[T2 Schema]
    T2 --> T3[T3 Structure e estoque]
    T2 --> T4[T4 Categoria]
    T3 --> T5[T5 Grade e vínculo]
    T5 --> T6[T6 PUT garage]
    T5 --> T7[T7 Reserva]
    T5 --> T12[T12 Seeds]
    T8[T8 floor-stack] --> T9[T9 Mapa]
    T9 --> T10[T10 Editor]
    T7 --> T11[T11 Corretor]
    T7 --> T12
    T4 --> T13[T13 Traceability]
    T6 --> T13
    T10 --> T13
    T11 --> T13
    T12 --> T13
```

T8 começa junto com T1. T4 espera só T2 e não espera T3. O restante do backend é em fila porque os testes Pest compartilham o container.

## Task Breakdown

### T1: Regras de número, ordinal e código

**Status**: Done — 32 testes, 33 assertions. `UnitCode` legado intacto.

**What**: `UnitRole` e `FloorStructureRules` com número, ordinal, código e finalidades permitidas.
**Where**: `backend/app/Enums/UnitRole.php`, `backend/app/Support/FloorStructureRules.php`, `backend/tests/Unit/Buildings/FloorStructureRulesTest.php`
**Depends on**: None
**Reuses**: `BuildingCategory`, `FloorKind`
**Requirement**: REQ-PAV-003, REQ-PAV-004, REQ-PAV-005

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `laravel-best-practices`, `opim-conventions`

**Done when**:

- [ ] `assertFloorNumber` recusa `1` e aceita `… -1, 0, 2, 3`
- [ ] Ordinal: `0 → 1`, `2 → 2`, `3 → 3`
- [ ] Códigos: hall habitável `101`, hall vaga `V01`, subsolo `S1-01`, andar 2 habitável ou garagem `201`
- [ ] Residencial não devolve `commercial`; comercial não devolve `residential`; misto devolve as duas; hall e garagem entram nos três
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=FloorStructureRules`
- [ ] Nenhum teste desse arquivo foi apagado para ficar verde

**Tests**: unit
**Gate**: quick

**Commit**: `feat(floors): fixar regras de número e código do pavimento`

---

### T2: Schema de papel, estoque e vaga presa

**Status**: Done — FloorStructureSchema 5 testes, FloorTowerSchema 5 testes.

**What**: Colunas e tabelas do design, models, factories e backfill de `role`.
**Where**: migration nova, `Floor.php`, `Unit.php`, factories, `backend/tests/Feature/Buildings/FloorStructureSchemaTest.php`
**Depends on**: T1
**Reuses**: `BelongsToTenant`, `HasUuids`, `reservation_garage_units` intacto
**Requirement**: REQ-PAV-002, REQ-PAV-007, REQ-PAV-008, REQ-PAV-013

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `laravel-best-practices`, `opim-conventions`

**Done when**:

- [ ] `units.role` default `habitable`; unidade em pavimento `garage` nasce `garage` no backfill
- [ ] `units.no_garage` default false; `units.garage_floor_id` nullable
- [ ] `floor_garage_stocks` unique `(floor_id, garage_floor_id)`
- [ ] `unit_garage_assignments.garage_unit_id` unique
- [ ] `Unit::isGarage()` lê `role`
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=FloorStructureSchema`
- [ ] Factories existentes continuam criando unidade

**Tests**: integration
**Gate**: quick

**Commit**: `feat(floors): guardar papel da unidade, estoque e vaga presa`

---

### T3: Structure com hall fixo e estoque

**Status**: Done — BuildingStructure 27 testes, 135 asserções. OpenAPI do `PUT structure` atualizado.

**What**: `BuildingStructureService` recusa torre inválida e `FloorGarageStockService` grava `garage_floor_numbers`.
**Where**: `backend/app/Services/BuildingStructureService.php`, `backend/app/Services/FloorGarageStockService.php`, `BuildingStructureController`, `backend/tests/Feature/Buildings/BuildingStructureTest.php`, trecho de structure em `docs/api/openapi.yaml`
**Depends on**: T2
**Reuses**: `syncFloors`, `assertLockedFloorsKept`, `FloorStructureRules`
**Requirement**: REQ-PAV-001, REQ-PAV-003, REQ-PAV-004, REQ-PAV-005, REQ-PAV-007

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `laravel-best-practices`, `opim-conventions`

**Done when**:

- [ ] Torre sem hall no `0`, com dois halls, com número `1` ou com subsolo que não é garagem responde 422
- [ ] Finalidade fora da categoria responde 422
- [ ] `garage_floor_numbers` persiste origens da mesma torre; origem inválida responde 422
- [ ] Remover origem que ainda tem vaga presa ou restrição responde 422
- [ ] `floors_count` conta só número `>= 2`
- [ ] OpenAPI do `PUT structure` descreve `garage_floor_numbers`
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=BuildingStructure`
- [ ] Casos antigos do arquivo continuam passando

**Tests**: integration
**Gate**: quick

**Commit**: `feat(floors): prender o hall no térreo e ligar o estoque de garagem`

---

### T4: Bloqueio de troca de categoria

**Status**: Done — BuildingTest 34 testes, 147 asserções. 422 antes do update. OpenAPI inalterado.

**What**: PATCH do empreendimento não grava categoria incompatível com pavimento ou loja no hall.
**Where**: `backend/app/Http/Controllers/Api/Builder/BuildingController.php`, `backend/tests/Feature/Buildings/BuildingTest.php`, schema Building no OpenAPI se o PATCH mudar
**Depends on**: T2
**Reuses**: `BuildingCategory`, `FloorStructureRules::allowedKinds`
**Requirement**: REQ-PAV-006

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `laravel-best-practices`, `opim-conventions`

**Done when**:

- [ ] Residencial → comercial com pavimento residencial responde 422 e a categoria permanece
- [ ] Comercial → residencial com pavimento comercial, ou com loja no hall, responde 422
- [ ] Ida para `mixed` passa
- [ ] 401/403 e isolamento de tenant cobertos no mesmo arquivo
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=BuildingTest`

**Tests**: integration
**Gate**: quick

**Commit**: `feat(floors): bloquear categoria incompatível com o pavimento`

---

### T5: Grade com papel, código e vaga presa

**Status**: Done — BuildingUnitGrid 21 testes, 90 asserções. OpenAPI da grade atualizado.

**What**: `UnitGarageAssignmentService::sync` e a grade recusam papel ou código fora da regra.
**Where**: `backend/app/Services/UnitGarageAssignmentService.php`, `backend/app/Services/BuildingUnitGridService.php`, `BuildingUnitGridController`, `backend/tests/Feature/Buildings/BuildingUnitGridTest.php`, OpenAPI `unit-grid`
**Depends on**: T3
**Reuses**: `FloorStructureRules::unitCode`, upsert atual da grade
**Requirement**: REQ-PAV-002, REQ-PAV-008, REQ-PAV-009

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `laravel-best-practices`, `opim-conventions`

**Done when**:

- [ ] Hall residencial recusa unidade habitável; hall comercial aceita `101` e `V01` juntos
- [ ] Código divergente (`L01`, `001`) responde 422
- [ ] Unidade nova grava `no_garage = false` e zero vagas presas
- [ ] `assigned_garage_codes` prende vaga do estoque; vaga de outro pavimento responde 422
- [ ] `no_garage = true` limpa restrição e vínculos
- [ ] OpenAPI da grade inclui `role`, `no_garage`, `garage_floor_number`, `assigned_garage_codes`
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=BuildingUnitGrid`

**Tests**: integration
**Gate**: quick

**Commit**: `feat(floors): validar código e vaga presa na grade`

---

### T6: Desvincular vaga no empreendimento publicado

**Status**: Done — UnitGarageAssignment 8 testes, 40 asserções. Rota `PUT /api/builder/units/{unit}/garage`.

**What**: `PUT /api/builder/units/{unit}/garage` chama o mesmo sync da grade.
**Where**: controller e rota em `backend/routes/api.php`, Form Request, `backend/tests/Feature/Buildings/UnitGarageAssignmentTest.php`, OpenAPI
**Depends on**: T5
**Reuses**: `UnitGarageAssignmentService`
**Requirement**: REQ-PAV-008, REQ-PAV-012

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `laravel-best-practices`, `opim-conventions`

**Done when**:

- [ ] Happy path substitui vagas presas, restrição e a marca "sem vaga"
- [ ] Desvincular vaga `available` funciona
- [ ] Desvincular vaga em reserva ou venda responde 422
- [ ] 401, 403 e tenant alheio cobertos
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=UnitGarageAssignment`

**Tests**: integration
**Gate**: quick

**Commit**: `feat(floors): permitir desvincular vaga fora da reserva`

---

### T7: Reserva dentro do estoque e venda avulsa

**Status**: Done — ReservationGarageSpots 22 testes, 91 asserções.

**What**: `ReservationGarageService` une vagas presas, filtra extras e aceita vaga sem vínculo como item principal.
**Where**: `backend/app/Services/ReservationGarageService.php`, `Broker/ReservationController.php`, `backend/tests/Feature/Reservations/ReservationGarageSpotsTest.php`, OpenAPI do pre-hold e do store
**Depends on**: T5
**Reuses**: `attachLocked`, `syncStatus`, `detachAndRelease`
**Requirement**: REQ-PAV-009, REQ-PAV-010, REQ-PAV-011, REQ-PAV-013

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `laravel-best-practices`, `opim-conventions`

**Done when**:

- [ ] Unidade "sem vaga" com `garage_unit_ids` responde 422
- [ ] Reserva de unidade com vaga presa grava a presa mesmo sem o cliente reenviar o id, e aceita extra livre do estoque
- [ ] Extra fora do estoque, presa a outra unidade ou já reservada responde 422
- [ ] Vaga sem vínculo é item principal com `garage_unit_ids` vazio
- [ ] Vaga presa como item principal responde 422
- [ ] Cancelar devolve a vaga presa para a unidade, não para o estoque livre
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=ReservationGarageSpots`

**Tests**: integration
**Gate**: quick

**Commit**: `feat(floors): limitar a reserva ao estoque e vender vaga avulsa`

---

### T8: Mapa puro da torre [P]

**Status**: Done — 23 testes em `floor-stack.test.ts`. Tipos novos em `api.ts`. Telas que ainda esperam hall no `1` ficam na T9.

**What**: `floor-stack.ts` nasce o hall no `0`, pula o `1` e gera os códigos novos.
**Where**: `frontend/src/apps/builder/lib/floor-stack.ts`, `frontend/src/apps/builder/lib/floor-stack.test.ts`
**Depends on**: None
**Reuses**: `buildSkeleton`, `unitCode`, `structurePayload`, `unitGridPayload`
**Requirement**: REQ-PAV-001, REQ-PAV-002, REQ-PAV-003, REQ-PAV-004, REQ-PAV-005

**Tools**:

- MCP: NONE
- Skill: `opim-conventions`

**Done when**:

- [ ] `buildSkeleton` cria hall no `0` e o andar seguinte no `2`
- [ ] `nextFloorNumber` faz `0 + 1 = 2` e `2 - 1 = 0`
- [ ] `removeFloor` não remove o `0`
- [ ] `normalizeFloorsBelowHall` não reescreve finalidade
- [ ] `unitCode` cobre `101`, `V01`, `S1-01`, `201`
- [ ] `floorPurposeOptions` recebe a categoria
- [ ] Payload de structure leva `garage_floor_numbers`; payload da grade leva `role`, `no_garage`, `garage_floor_number`, `assigned_garage_codes`
- [ ] Gate: `docker compose exec frontend pnpm test -- floor-stack.test.ts`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(floors): alinhar o mapa ao hall fixo e aos códigos novos`

---

### T9: Mapa visual do hall e da finalidade

**Status**: Done — WizardStructureStep 28 testes, floor-stack 24, StructureEditor 7. `BuildingWizardPage` alinhado ao hall no 0.

**What**: A pilha não remove o hall, filtra a finalidade pela categoria e deixa loja e vaga no hall quando a categoria permite.
**Where**: `frontend/src/apps/builder/components/StructureFloorMap.tsx`, `frontend/src/apps/builder/components/WizardStructureStep.test.tsx`
**Depends on**: T8
**Reuses**: `floorPurposeOptions`, `removeFloor`, `StructureEditor` context
**Requirement**: REQ-PAV-001, REQ-PAV-002, REQ-PAV-005

**Tools**:

- MCP: NONE
- Skill: `opim-conventions`, `vercel-composition-patterns`

**Done when**:

- [ ] Não há ação de remover o térreo
- [ ] Empreendimento residencial não oferece comercial; comercial não oferece residencial
- [ ] Hall comercial ou misto adiciona loja `101` e vaga `V01`
- [ ] Hall residencial adiciona só vaga, ou fica vazio
- [ ] Gate: `docker compose exec frontend pnpm test -- WizardStructureStep.test.tsx`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(floors): mostrar hall fixo e finalidade pela categoria`

---

### T10: Estoque e vaga na unidade

**Status**: Done — StructureEditor 11 testes. Seletor também no mapa do wizard.

**What**: O editor grava os pavimentos de estoque e, na unidade, "sem vaga", vagas presas e restrição.
**Where**: `frontend/src/apps/builder/components/StructureEditor.tsx`, `frontend/src/apps/builder/components/StructureEditor.test.tsx`
**Depends on**: T9
**Reuses**: campos já previstos no payload da T8
**Requirement**: REQ-PAV-007, REQ-PAV-008

**Tools**:

- MCP: NONE
- Skill: `opim-conventions`, `vercel-composition-patterns`

**Done when**:

- [ ] Pavimento residencial ou comercial escolhe zero ou mais origens de garagem
- [ ] Unidade marca "sem vaga", prende vaga do estoque e restringe a um pavimento desse estoque
- [ ] "Sem vaga" limpa a lista de vagas presas na tela
- [ ] Gate: `docker compose exec frontend pnpm test -- StructureEditor.test.tsx`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(floors): configurar estoque e vaga da unidade no editor`

---

### T11: Picker do corretor e vaga avulsa

**Status**: Done — BrokerUnitsDialog 14 testes. ReservationGarageSpots 22 testes.

**What**: O corretor vê só o estoque permitido e pré-reserva vaga sem vínculo.
**Where**: `frontend/src/apps/broker/components/BrokerUnitsDialog.tsx`, `frontend/src/apps/broker/components/BrokerUnitsDialog.test.tsx`, tipos em `frontend/src/lib/api.ts`
**Depends on**: T7
**Reuses**: pre-hold atual, `is_garage` da API
**Requirement**: REQ-PAV-010, REQ-PAV-011

**Tools**:

- MCP: NONE
- Skill: `opim-conventions`, `vercel-composition-patterns`

**Done when**:

- [ ] Unidade "sem vaga" não abre picker
- [ ] Picker lista vagas livres do estoque; com restrição, só desse pavimento
- [ ] Vagas presas aparecem incluídas e o corretor acrescenta extras
- [ ] Vaga sem vínculo tem pré-reserva; vaga presa não tem
- [ ] Gate: `docker compose exec frontend pnpm test -- BrokerUnitsDialog.test.tsx`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(floors): filtrar vagas do corretor pelo estoque do pavimento`

---

### T12: Seeds no esquema novo

**Status**: Done — WizardBuildingSeeder 4 testes, 80 asserções.

**What**: Seeders de empreendimento e reserva nascem com hall no `0` e sem andar `1`.
**Where**: `WizardBuildingSeeder`, `UnitSeeder`, `ReservationSeeder`, teste de seeder já existente
**Depends on**: T5, T7
**Reuses**: códigos `S1-01` e o vínculo que a reserva já cria
**Requirement**: REQ-PAV-014

**Tools**:

- MCP: NONE
- Skill: `pest-testing`, `opim-conventions`

**Done when**:

- [ ] Hall de teste está no `0`; nenhum andar de teste usa número `1`
- [ ] Pelo menos um caso cobre loja `101` com vaga `V01` no hall, e um apto com vaga presa
- [ ] ReservationSeeder continua atrelando vaga sem quebrar a unique
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=WizardBuildingSeeder`
- [ ] Sem `migrate:fresh`

**Tests**: integration
**Gate**: quick

**Commit**: `feat(floors): alinhar seeds ao hall no térreo`

---

### T13: Rastreio

**Status**: Done — `TRACEABILITY.md` e `SEEDS.md`.

**What**: `TRACEABILITY.md` aponta REQ-PAV-* para os arquivos desta feature. Spec e roadmap passam a refletir o execute.
**Where**: `.specs/codebase/TRACEABILITY.md`
**Depends on**: T4, T6, T10, T11, T12
**Reuses**: tabelas já existentes de `building-wizard-redesign` e `reservation-garage-spots`
**Requirement**: REQ-PAV-001 a REQ-PAV-014

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Cada REQ-PAV tem arquivo de backend, frontend ou teste
- [ ] `STATE.md` fica a cargo do orquestrador, fora desta task

**Tests**: none
**Gate**: none

**Commit**: `docs(floors): rastrear a estrutura de pavimentos`

---

## Parallel Execution Map

```text
Fase 1
  T1 e T8 [P]

Fase 2
  T1 → T2 → T3 → T5 → T6
                 └→ T7
  T2 → T4

Fase 3
  T8 → T9 → T10
  T7 → T11

Fase 4
  T5 + T7 → T12

Fase 5
  T4, T6, T10, T11, T12 → T13
```

T4 não divide arquivo com T3, mas o Pest roda em fila. T11 espera a T7 porque o picker depende do contrato da reserva.

## Granularity Check

| Task | Escopo | Status |
|------|--------|--------|
| T1 Regras | 1 support + enum + teste | ✅ |
| T2 Schema | migration + models que ela introduz | ✅ coeso, senão o teste não sobe |
| T3 Structure | endpoint + service de estoque chamado por ele | ✅ |
| T4 Categoria | 1 endpoint | ✅ |
| T5 Grade | endpoint + service de vínculo chamado por ele | ✅ |
| T6 PUT garage | 1 endpoint | ✅ |
| T7 Reserva | 1 service no fluxo já existente | ✅ |
| T8 floor-stack | 1 módulo | ✅ |
| T9 Mapa | 1 componente | ✅ |
| T10 Editor | 1 componente | ✅ |
| T11 Corretor | 1 componente + tipos que ele lê | ✅ |
| T12 Seeds | seeders da mesma regra | ✅ |
| T13 Rastreio | 1 índice | ✅ |

## Diagram-Definition Cross-Check

| Task | Depends on | Diagrama | Status |
|------|------------|----------|--------|
| T1 | None | entrada | ✅ |
| T2 | T1 | T1 → T2 | ✅ |
| T3 | T2 | T2 → T3 | ✅ |
| T4 | T2 | T2 → T4 | ✅ |
| T5 | T3 | T3 → T5 | ✅ |
| T6 | T5 | T5 → T6 | ✅ |
| T7 | T5 | T5 → T7 | ✅ |
| T8 | None | entrada, `[P]` com T1 | ✅ |
| T9 | T8 | T8 → T9 | ✅ |
| T10 | T9 | T9 → T10 | ✅ |
| T11 | T7 | T7 → T11 | ✅ |
| T12 | T5, T7 | T5 → T12 e T7 → T12 | ✅ |
| T13 | T4, T6, T10, T11, T12 | as cinco setas | ✅ |

## Test Co-location Validation

| Task | Camada | TESTING.md | Task | Status |
|------|--------|------------|------|--------|
| T1 | regra de negócio | unit | unit | ✅ |
| T2 | schema de domínio | feature do schema, como `FloorTowerSchemaTest` | integration | ✅ |
| T3 | endpoint structure | feature + 422 | integration | ✅ |
| T4 | endpoint building | feature + 401/403 + tenant | integration | ✅ |
| T5 | endpoint unit-grid | feature + 422 | integration | ✅ |
| T6 | endpoint novo | feature + 401/403 + 422 + tenant | integration | ✅ |
| T7 | endpoint de reserva | feature + 422 | integration | ✅ |
| T8 | função pura | unit no frontend | unit | ✅ |
| T9 | componente com interação | Vitest | unit | ✅ |
| T10 | componente com interação | Vitest | unit | ✅ |
| T11 | componente com interação | Vitest | unit | ✅ |
| T12 | seeder | teste de seeder | integration | ✅ |
| T13 | índice de docs | sem camada de código | none | ✅ |

OpenAPI entra na task do endpoint (T3, T4, T5, T6, T7), não numa task separada.
