---
feature: dations
status: approved
---

# Tasks — Dações da construtora

**Design**: `.specs/features/dations/design.md`
**Spec**: `.specs/features/dations/spec.md`
**Status**: Approved

Linear: [OPO-9](https://linear.app/oportalimobiliario/issue/OPO-9/dacoes-da-construtora). Uma issue por task.

| Task | Issue | Estado |
|------|-------|--------|
| T1 | [OPO-10](https://linear.app/oportalimobiliario/issue/OPO-10) | Done |
| T2 | [OPO-11](https://linear.app/oportalimobiliario/issue/OPO-11) | Done |
| T3 | [OPO-12](https://linear.app/oportalimobiliario/issue/OPO-12) | Done |
| T4 | [OPO-13](https://linear.app/oportalimobiliario/issue/OPO-13) | Todo |
| T5 | [OPO-18](https://linear.app/oportalimobiliario/issue/OPO-18) | Todo |
| T6 | [OPO-14](https://linear.app/oportalimobiliario/issue/OPO-14) | Todo |
| T7 | [OPO-16](https://linear.app/oportalimobiliario/issue/OPO-16) | Todo |
| T8 | [OPO-15](https://linear.app/oportalimobiliario/issue/OPO-15) | Todo |
| T9 | [OPO-17](https://linear.app/oportalimobiliario/issue/OPO-17) | Todo |
| T10 | [OPO-19](https://linear.app/oportalimobiliario/issue/OPO-19) | Todo |
| T11 | [OPO-20](https://linear.app/oportalimobiliario/issue/OPO-20) | Todo |
| T12 | [OPO-21](https://linear.app/oportalimobiliario/issue/OPO-21) | Todo |
| T13 | [OPO-22](https://linear.app/oportalimobiliario/issue/OPO-22) | Todo |
| T14 | [OPO-23](https://linear.app/oportalimobiliario/issue/OPO-23) | Todo |
| T15 | [OPO-24](https://linear.app/oportalimobiliario/issue/OPO-24) | Todo |
| T16 | [OPO-25](https://linear.app/oportalimobiliario/issue/OPO-25) | Done |

Ordem: backend antes do frontend que consome a API. 1 commit atômico por task. Comandos sempre via Docker. Sem `migrate:fresh`.

O próximo chat executa a partir de T4. Não implementar além da task da vez.

## Execution Plan

### Fase 1 — Fundação

T1 e T2 não compartilham arquivo.

```text
T1 ──┐
T2 ──┤
```

### Fase 2 — Regra e permissão já usadas

```text
T1 ──→ T3 ──→ T4 ──→ T5 ──→ T6 ──→ T7
T1 ──→ T16
T2 ──────────────→ T4
T2 ──→ T9
```

T16 pode andar em paralelo com T3–T7. T9 pode andar em paralelo com T3–T8.

### Fase 3 — Tela

```text
T5 ──┬──→ T8 ──┬──→ T10 ──┐
T6 ──┘         │          ├──→ T15
T9 ────────────┤          │
               └──→ T11 ──┼──→ T12 ──┐
                          ├──→ T13 ──┼──→ T15
                          └──→ T14 ──┘
```

T10 é independente de T11. T12, T13 e T14 são independentes entre si.

---

## Task Breakdown

### T1: Ficha, galeria e rótulo

**What**: Migration de `dations`, `dation_amenity` e `dation_media`; enums; models `Dation` e `DationMedia`; factories; `listLabel()` e `addressIsComplete()`.
**Where**: `backend/database/migrations/`, `backend/app/Models/Dation.php`, `backend/app/Models/DationMedia.php`, `backend/app/Enums/Dation*.php`, `backend/database/factories/`, `backend/tests/Unit/Dations/DationLabelTest.php`
**Depends on**: None
**Reuses**: `Building` (`BelongsToTenant`, `HasUuids`, colunas de endereço), `building_media` (bigint, `sort_order`, disco)
**Requirement**: REQ-DAC-004, REQ-DAC-005, REQ-DAC-008, REQ-DAC-010

**Done when**:

- [x] `dations` não tem chave para unidade, reserva ou venda
- [x] Rótulo com bairro, só com cidade, e sem tipo ("Imóvel")
- [x] Endereço completo exige CEP de 8 dígitos, logradouro, número, bairro, cidade e UF. Complemento não entra
- [x] Gate: `docker compose exec backend php artisan test --compact --filter=DationLabel`
- [x] Test count: 5 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): cria a ficha e o rótulo de endereço`

---

### T2: Permissão `dations.manage` [P]

**What**: Constante, label "Gerir dações" e inclusão em `all()`. Teste de que o usuário principal recebe e o comercial do seed não.
**Where**: `backend/app/Support/BuilderPermissions.php`, `frontend/src/apps/builder/lib/builder-permissions.ts`, `backend/tests/Feature/Builder/DationPermissionTest.php`
**Depends on**: None
**Reuses**: `BuilderPermissions::assign` no `UserSeeder` via `all()`
**Requirement**: REQ-DAC-002, REQ-DAC-003

**Done when**:

- [x] `BuilderPermissions::all()` e o espelho do frontend contêm `dations.manage`
- [x] Seed do alpha tem a permissão. Seed do comercial não tem
- [x] Quem não tem a permissão continua sem ela
- [x] Gate: `docker compose exec backend php artisan test --compact --filter=DationPermission`
- [x] Test count: 2 testes novos passam, nenhum teste antigo removido

**Tests**: feature
**Gate**: quick
**Commit**: `feat(dations): adiciona a permissão de gerir dações`

---

### T3: Regras da ficha

**What**: `DationService` com create, update, publish, unpublish e delete. Troca de tipo zera só os números do tipo antigo. Publicar sem endereço completo ou sem foto falha. Update que quebra a regra despublica. Ônus com texto só quando há dívida. CPF validado e gravado em dígitos.
**Where**: `backend/app/Services/DationService.php`, `backend/tests/Unit/Services/DationServiceTest.php`
**Depends on**: T1
**Reuses**: `Cpf::rule()`, transação do Laravel, `DationMedia` para contar foto
**Requirement**: REQ-DAC-011, REQ-DAC-012, REQ-DAC-013, REQ-DAC-014, REQ-DAC-016, REQ-DAC-019, REQ-DAC-021, REQ-DAC-022

**Done when**:

- [x] Casa perde área privativa, andar e condomínio ao virar terreno. Endereço, descrição, valor e adicionais ficam
- [x] `publish` lança 422 sem endereço completo e sem mídia
- [x] `update` de ficha publicada sem foto ou sem endereço grava `published = false`
- [x] `unpublish` zera `published_at` mesmo com a ficha completa
- [x] CPF inválido falha. CPF mascarado grava 11 dígitos
- [x] Gate: `docker compose exec backend php artisan test --compact --filter=DationService`
- [x] Test count: 6 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): aplica tipo, patrimônio e publicação`

---

### T4: CRUD da ficha

**What**: Policy, Form Requests e rotas de listar, criar, ver, atualizar e excluir. O PATCH não aceita `published`. A lista omite CPF, nome do antigo proprietário, matrícula e texto do ônus. A busca `q` filtra o endereço.
**Where**: `backend/app/Policies/DationPolicy.php`, `backend/app/Http/Controllers/Api/Builder/DationController.php`, `backend/app/Http/Requests/Builder/`, `backend/routes/api.php`, `docs/api/openapi.yaml`, `backend/tests/Feature/Builder/DationTest.php`
**Depends on**: T2, T3
**Reuses**: middleware `builder` + tenant, `AuthorizesBuilderTenant`
**Requirement**: REQ-DAC-001, REQ-DAC-002, REQ-DAC-004, REQ-DAC-007, REQ-DAC-008, REQ-DAC-013, REQ-DAC-023, REQ-DAC-024

**Done when**:

- [ ] Happy path de POST, GET, PATCH e DELETE no tenant
- [ ] 401 sem token, 403 sem permissão, 403 de outro tenant
- [ ] 422 de valor negativo e de CPF inválido
- [ ] Rascunho incompleto grava. Lista não traz patrimônio. Detalhe traz
- [ ] `q` acha por bairro e cidade
- [ ] OpenAPI ganha os paths desse CRUD
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=DationTest`
- [ ] Test count: 8 testes novos passam, nenhum teste antigo removido

**Tests**: feature
**Gate**: quick
**Commit**: `feat(dations): abre o crud da ficha no portal da construtora`

---

### T5: Publicar e voltar para rascunho

**What**: `POST .../publish` e `POST .../unpublish`. Nenhuma rota pública, de corretor ou de admin.
**Where**: `DationController`, `backend/routes/api.php`, `docs/api/openapi.yaml`, `backend/tests/Feature/Builder/DationPublishTest.php`
**Depends on**: T4
**Reuses**: `DationService::publish` e `unpublish`
**Requirement**: REQ-DAC-019, REQ-DAC-020, REQ-DAC-022

**Done when**:

- [ ] Publicar com endereço completo e uma foto grava `published` e `published_at`
- [ ] Publicar sem um dos dois responde 422 e mantém rascunho
- [ ] Despublicar com a ficha completa volta para rascunho
- [ ] `php artisan route:list` não mostra dação em `public`, `broker` ou `admin`
- [ ] OpenAPI ganha as duas rotas
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=DationPublish`
- [ ] Test count: 4 testes novos passam, nenhum teste antigo removido

**Tests**: feature
**Gate**: quick
**Commit**: `feat(dations): publica a ficha só dentro do admin`

---

### T6: Galeria

**What**: Upload, reordenação, download e exclusão. A capa é o menor `sort_order`. Apagar a última foto de uma ficha publicada despublica. Excluir a ficha apaga os arquivos.
**Where**: `backend/app/Http/Controllers/Api/Builder/DationMediaController.php`, `backend/routes/api.php`, `docs/api/openapi.yaml`, `backend/tests/Feature/Builder/DationMediaTest.php`
**Depends on**: T5
**Reuses**: MIME JPEG, PNG e WebP de `BuildingMediaController`. Sem PDF e sem categoria
**Requirement**: REQ-DAC-018, REQ-DAC-021, REQ-DAC-023

**Done when**:

- [ ] Upload feliz, 422 para PDF, 403 de outro tenant
- [ ] `PATCH .../media/order` define a capa
- [ ] Delete da última foto despublica
- [ ] Delete da ficha remove o arquivo do disco
- [ ] OpenAPI ganha as rotas de mídia
- [ ] Gate: `docker compose exec backend php artisan test --compact --filter=DationMedia`
- [ ] Test count: 5 testes novos passam, nenhum teste antigo removido

**Tests**: feature
**Gate**: quick
**Commit**: `feat(dations): adiciona a galeria da ficha`

---

### T7: Índices da documentação

**What**: Glossário, permissões, frontend e traceability apontam para a dação. Não cria comportamento novo.
**Where**: `.specs/codebase/GLOSSARY.md`, `.specs/codebase/PERMISSIONS.md`, `.specs/codebase/FRONTEND.md`, `.specs/codebase/TRACEABILITY.md`
**Depends on**: T6
**Reuses**: linhas existentes desses índices
**Requirement**: REQ-DAC-001, REQ-DAC-002, REQ-DAC-025

**Done when**:

- [ ] Glossário mapeia dação → `dation` e a permissão `dations.manage`
- [ ] `PERMISSIONS.md` descreve o que a permissão libera
- [ ] `FRONTEND.md` lista `/dations`, `/dations/new` e `/dations/:id`
- [ ] `TRACEABILITY.md` cita os REQ-DAC e os arquivos criados em T1–T6
- [ ] Gate: revisão dos quatro arquivos. Sem comando de teste

**Tests**: none
**Gate**: none
**Commit**: `docs(dations): aponta glossário, permissão e rotas`

---

### T8: Cliente HTTP

**What**: Tipos e funções `builderApi` da ficha e da galeria.
**Where**: `frontend/src/lib/api.ts`
**Depends on**: T5, T6
**Reuses**: `builderApi.lookupCep`, `builderApi.listAmenities`, `apiFetch`
**Requirement**: REQ-DAC-006, REQ-DAC-009, REQ-DAC-015

**Done when**:

- [ ] Há list, get, create, update, publish, unpublish, delete, upload, reorder e delete de mídia
- [ ] O tipo da lista não inclui CPF nem texto de ônus
- [ ] O tipo do detalhe inclui patrimônio e `amenity_ids`
- [ ] Gate: `docker compose exec frontend pnpm exec tsc --noEmit`
- [ ] Test count: sem teste novo. O `tsc` não introduz erro

**Tests**: none
**Gate**: build
**Commit**: `feat(dations): expõe a ficha no cliente da construtora`

---

### T9: Menu e rotas [P]

**What**: Item "Dações" só com `dations.manage`. Rotas `/dations`, `/dations/new` e `/dations/:id` no portal da construtora.
**Where**: `frontend/src/config/dashboard-nav.tsx`, `frontend/src/apps/builder/components/BuilderDashboardShell.tsx`, `frontend/src/App.tsx`, `frontend/src/apps/builder/components/BuilderDashboardShell.test.tsx`
**Depends on**: T2
**Reuses**: filtro de `contracts.manage` no shell
**Requirement**: REQ-DAC-002, REQ-DAC-025

**Done when**:

- [ ] Sem a permissão, o item não renderiza
- [ ] Com a permissão, o item aponta para `/dations`
- [ ] As três rotas existem e as páginas podem ser placeholder até T10 e T11
- [ ] Gate: `docker compose exec frontend pnpm test -- BuilderDashboardShell`
- [ ] Test count: 1 teste novo passa, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): mostra o módulo só para quem pode gerir`

---

### T10: Listagem [P]

**What**: Lista com rótulo, tipo, valor e status. Busca por endereço. Excluir pede confirmação.
**Where**: `frontend/src/apps/builder/DationsPage.tsx`, `frontend/src/apps/builder/DationsPage.test.tsx`
**Depends on**: T8, T9
**Reuses**: `BuilderDashboardShell`, padrão de lista do portal da construtora
**Requirement**: REQ-DAC-008, REQ-DAC-023

**Done when**:

- [ ] A busca chama a API com `q`
- [ ] Excluir confirmado chama delete e tira a linha
- [ ] Cancelar a confirmação não chama delete
- [ ] Gate: `docker compose exec frontend pnpm test -- DationsPage`
- [ ] Test count: 3 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): lista as fichas pelo endereço`

---

### T11: Formulário e aba Geral [P]

**What**: O mesmo formulário em `/dations/new` e `/dations/:id`. Abas no rodapé, todas clicáveis. Aba Geral com tipo, valor, endereço, CEP e patrimônio. O primeiro Salvar cria a ficha e troca a URL para `/dations/:id`.
**Where**: `frontend/src/apps/builder/components/dation-form/`, `frontend/src/apps/builder/DationFormPage.tsx`, `frontend/src/apps/builder/DationFormPage.test.tsx`
**Depends on**: T8, T9
**Reuses**: chrome do wizard do empreendimento, sem `maxReachable`. CEP de `builderApi.lookupCep`
**Requirement**: REQ-DAC-006, REQ-DAC-007, REQ-DAC-009, REQ-DAC-010, REQ-DAC-011, REQ-DAC-012

**Done when**:

- [ ] Novo e edição renderizam as quatro abas e dá para abrir Fotos sem passar pela Geral
- [ ] CEP preenche logradouro, bairro, cidade e UF e o campo continua editável
- [ ] Salvar incompleto no novo faz POST e navega para a ficha criada
- [ ] Salvar na edição faz PATCH
- [ ] Gate: `docker compose exec frontend pnpm test -- DationFormPage`
- [ ] Test count: 4 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): abre o mesmo formulário no novo e na edição`

---

### T12: Aba Características [P]

**What**: Campos numéricos conforme o tipo e a lista de adicionais do catálogo atual. Trocar o tipo limpa, no payload, os números que não pertencem ao tipo novo.
**Where**: `frontend/src/apps/builder/components/dation-form/DationFeaturesTab.tsx`, `frontend/src/apps/builder/components/dation-form/DationFeaturesTab.test.tsx`
**Depends on**: T11
**Reuses**: `builderApi.listAmenities`
**Requirement**: REQ-DAC-014, REQ-DAC-015, REQ-DAC-016

**Done when**:

- [ ] Terreno mostra área, topografia e murado. Casa e apartamento mostram os campos do desenho
- [ ] Os adicionais visíveis são os devolvidos por `listAmenities`, sem filtro por tipo
- [ ] Trocar de apartamento para terreno não envia área privativa, andar nem condomínio
- [ ] Gate: `docker compose exec frontend pnpm test -- DationFeaturesTab`
- [ ] Test count: 3 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): muda as características conforme o tipo`

---

### T13: Aba Descrição [P]

**What**: Texto livre opcional, sem botão de IA.
**Where**: `frontend/src/apps/builder/components/dation-form/DationDescriptionTab.tsx`, `frontend/src/apps/builder/components/dation-form/DationDescriptionTab.test.tsx`
**Depends on**: T11
**Reuses**: textarea do descritivo do empreendimento, sem a ação de gerar
**Requirement**: REQ-DAC-017

**Done when**:

- [ ] Salvar envia `description` vazia ou preenchida
- [ ] Não existe ação de gerar texto
- [ ] Gate: `docker compose exec frontend pnpm test -- DationDescriptionTab`
- [ ] Test count: 2 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): acrescenta a descrição livre`

---

### T14: Aba Fotos [P]

**What**: Galeria com upload, ordem e capa na primeira posição. Antes do primeiro Salvar, a aba pede para salvar a ficha.
**Where**: `frontend/src/apps/builder/components/dation-form/DationPhotosTab.tsx`, `frontend/src/apps/builder/components/dation-form/DationPhotosTab.test.tsx`
**Depends on**: T11
**Reuses**: cliente de mídia de T8
**Requirement**: REQ-DAC-018

**Done when**:

- [ ] Sem id, a aba não chama upload
- [ ] Com id, upload e reorder chamam a API. A primeira da ordem aparece como capa
- [ ] Remover uma foto chama delete
- [ ] Gate: `docker compose exec frontend pnpm test -- DationPhotosTab`
- [ ] Test count: 3 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): monta a galeria com capa na primeira foto`

---

### T15: Publicar no formulário

**What**: Publicar fica desabilitado até haver endereço completo e uma foto. Voltar para rascunho fica visível quando a ficha está publicada. O servidor continua sendo a trava.
**Where**: `frontend/src/apps/builder/components/dation-form/DationFormFooter.tsx`, `frontend/src/apps/builder/DationFormPage.test.tsx`
**Depends on**: T12, T13, T14
**Reuses**: `publish` e `unpublish` do cliente
**Requirement**: REQ-DAC-019, REQ-DAC-021, REQ-DAC-022

**Done when**:

- [ ] Sem foto ou sem endereço, Publicar não dispara a API e o motivo aparece
- [ ] Com os dois, Publicar chama a API e o status passa a publicado
- [ ] 422 do servidor aparece no formulário
- [ ] Voltar para rascunho chama unpublish
- [ ] Gate: `docker compose exec frontend pnpm test -- DationFormPage`
- [ ] Test count: 3 testes novos passam, nenhum teste antigo removido

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dations): publica a ficha a partir do formulário`

---

### T16: Exemplo no seed [P]

**What**: Uma dação de exemplo no tenant alpha, em rascunho, com endereço em Bento Gonçalves.
**Where**: `backend/database/seeders/DationSeeder.php`, `backend/database/seeders/DatabaseSeeder.php`, `backend/tests/Feature/Seeders/DationSeederTest.php`
**Depends on**: T1
**Reuses**: `BuildingSeeder` como ordem de seed do tenant
**Requirement**: REQ-DAC-007

**Done when**:

- [x] O seed cria uma ficha do alpha, sem publicar e sem unidade
- [x] Rodar o seed de novo não duplica essa ficha
- [x] Gate: `docker compose exec backend php artisan test --compact --filter=DationSeeder`
- [x] Test count: 2 testes novos passam, nenhum teste antigo removido

**Tests**: feature
**Gate**: quick
**Commit**: `feat(dations): deixa uma ficha de exemplo no tenant alpha`

---

## Parallel Execution Map

```text
Fase 1:
  T1 [P]
  T2 [P]

Fase 2:
  T3 depois de T1
  T16 [P] depois de T1
  T9 [P] depois de T2

Fase 3:
  T4 depois de T2 e T3
  T5 depois de T4
  T6 depois de T5
  T5 e T6 em sequência: os dois editam routes/api.php e openapi.yaml

Fase 4:
  T7 depois de T6
  T8 depois de T5 e T6

Fase 5:
  T10 [P] depois de T8 e T9
  T11 [P] depois de T8 e T9

Fase 6:
  T12 [P] depois de T11
  T13 [P] depois de T11
  T14 [P] depois de T11

Fase 7:
  T15 depois de T12, T13 e T14
```

T5 e T6 não são paralelos. T12, T13 e T14 são, porque cada um tem arquivo próprio.

---

## Task Granularity Check

| Task | Escopo | Status |
|------|--------|--------|
| T1 | Um agregado: tabela, model e rótulo, testável junto | ✅ |
| T2 | Uma permissão nos dois espelhos | ✅ |
| T3 | Um serviço | ✅ |
| T4 | Um resource CRUD e o teste dele | ✅ |
| T5 | Duas ações do mesmo fluxo de status | ✅ |
| T6 | Um resource de mídia | ✅ |
| T7 | Índices, sem comportamento | ✅ |
| T8 | Um cliente | ✅ |
| T9 | Menu e rotas do módulo | ✅ |
| T10 | Uma página de lista | ✅ |
| T11 | O formulário e a aba Geral | ✅ |
| T12 | Uma aba | ✅ |
| T13 | Uma aba | ✅ |
| T14 | Uma aba | ✅ |
| T15 | O rodapé de publicação | ✅ |
| T16 | Um seeder | ✅ |

T1 junta migration e model de propósito. Separar deixaria a migration sem como provar o rótulo.

---

## Diagram-Definition Cross-Check

| Task | Depends on | Diagrama | Status |
|------|------------|----------|--------|
| T1 | None | Fase 1, sem entrada | ✅ |
| T2 | None | Fase 1, sem entrada | ✅ |
| T3 | T1 | T1 → T3 | ✅ |
| T4 | T2, T3 | T2 → T4 e T3 → T4 | ✅ |
| T5 | T4 | T4 → T5 | ✅ |
| T6 | T5 | T5 → T6 | ✅ |
| T7 | T6 | T6 → T7 | ✅ |
| T8 | T5, T6 | T5 → T8 e T6 → T8 | ✅ |
| T9 | T2 | T2 → T9 | ✅ |
| T10 | T8, T9 | T8 → T10 e T9 → T10 | ✅ |
| T11 | T8, T9 | T8 → T11 e T9 → T11 | ✅ |
| T12 | T11 | T11 → T12 | ✅ |
| T13 | T11 | T11 → T13 | ✅ |
| T14 | T11 | T11 → T14 | ✅ |
| T15 | T12, T13, T14 | As três → T15 | ✅ |
| T16 | T1 | T1 → T16 | ✅ |

T12, T13 e T14 não dependem uma da outra. T5 não depende de T6. T8 depende de T5 e de T6, e as duas setas estão na fase 3.

---

## Test Co-location Validation

Matriz usada, lida de `.specs/codebase/TESTING.md`: endpoint novo exige Feature Pest com happy path, 401/403, 422 e tenant. Regra de negócio exige unit Pest. Componente com interação exige Vitest. Documento e cliente sem interação não exigem suíte própria. Pest e Vitest em arquivos diferentes são paralelos. Tasks que editam o mesmo arquivo não levam `[P]`.

| Task | Camada | Matriz exige | Task diz | Status |
|------|--------|--------------|----------|--------|
| T1 | model e regra de rótulo | unit | unit | ✅ |
| T2 | permissão seedada | feature | feature | ✅ |
| T3 | regra de negócio | unit | unit | ✅ |
| T4 | endpoints | feature | feature | ✅ |
| T5 | endpoints | feature | feature | ✅ |
| T6 | endpoints | feature | feature | ✅ |
| T7 | documentação | none | none | ✅ |
| T8 | cliente HTTP | none | none | ✅ |
| T9 | menu com interação | unit (Vitest) | unit | ✅ |
| T10 | página com interação | unit (Vitest) | unit | ✅ |
| T11 | formulário com interação | unit (Vitest) | unit | ✅ |
| T12 | aba com interação | unit (Vitest) | unit | ✅ |
| T13 | aba com interação | unit (Vitest) | unit | ✅ |
| T14 | aba com interação | unit (Vitest) | unit | ✅ |
| T15 | publicação com interação | unit (Vitest) | unit | ✅ |
| T16 | seeder de domínio | feature | feature | ✅ |

---

## Como o próximo chat começa

1. Ler `AGENTS.md`, `.specs/project/STATE.md` e esta lista.
2. Executar só T1. Commit ao fechar a task. Marcar o checkbox.
3. Seguir a ordem. T2 pode ir junto de T1. T9 pode ir depois de T2, em paralelo com o backend.
4. Skills: `opim-conventions`, `laravel-best-practices`, `pest-testing` no backend. No frontend, `vercel-composition-patterns` e `vercel-react-best-practices`.
5. Não abrir rota pública, não ligar unidade e não filtrar adicional por tipo.
