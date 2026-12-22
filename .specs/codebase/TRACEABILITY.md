# Traceability — REQ → código

Índice para localizar implementação sem grep no repositório inteiro.  
Specs completas em `.specs/features/<feature>/spec.md`.

## Legenda

- **BE** = backend
- **FE** = frontend
- **—** = não aplicável ou inline na spec

---

## infra-docker

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-INFRA-001 | docker-compose serviços | `docker-compose.yml` | `docker-compose.yml` | — |
| REQ-INFRA-002 | PostgreSQL 16 | `docker-compose.yml` | — | — |
| REQ-INFRA-003 | Laravel API + Pest | `backend/` | — | `backend/tests/Feature/Api/HealthTest.php` |
| REQ-INFRA-004 | React + Vite + pnpm | — | `frontend/` | `frontend/vitest.config.ts` |
| REQ-INFRA-005 | `.env.example` | `.env.example` | `.env.example` | — |
| REQ-INFRA-006 | Comandos via Docker | `README.md`, `.cursor/rules/docker-exec.mdc` | idem | — |
| REQ-INFRA-007 | README quick start | `README.md` | `README.md` | — |

---

## tenancy

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-TEN-001 | TenantContext | `app/Tenancy/TenantContext.php` | — | `tests/Unit/Tenancy/TenantContextTest.php` |
| REQ-TEN-002 | BelongsToTenant | `app/Tenancy/Concerns/BelongsToTenant.php` | — | `tests/Unit/Tenancy/BelongsToTenantTest.php` |
| REQ-TEN-003 | SetTenantFromUser | `app/Tenancy/Middleware/SetTenantFromUser.php` | — | `tests/Feature/Tenancy/TenantIsolationTest.php` |
| REQ-TEN-004 | EnsureNoTenantContext (broker) | `app/Tenancy/Middleware/EnsureNoTenantContext.php` | — | `tests/Feature/Tenancy/TenantIsolationTest.php` |
| REQ-TEN-005 | Isolamento entre tenants | `bootstrap/app.php` (middleware priority) | — | `tests/Feature/Tenancy/TenantIsolationTest.php` |
| REQ-TEN-006 | TenantAwareJob | `app/Tenancy/Concerns/TenantAwareJob.php` | — | `tests/Unit/Tenancy/TenantAwareJobTest.php` |

---

## auth

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-AUTH-001 | Login Sanctum | `app/Http/Controllers/Api/AuthController.php` | `apps/auth/LoginPage.tsx` | `tests/Feature/Auth/LoginTest.php` |
| REQ-AUTH-002 | Roles admin/builder/broker | `database/seeders/RolePermissionSeeder.php` | — | `LoginTest.php` |
| REQ-AUTH-003 | Spatie teams = tenant_id | `SetPermissionsTeamId.php` | — | `tests/Feature/Builder/AuthorizationTest.php` |
| REQ-AUTH-004 | POST /api/auth/login | `AuthController.php`, `routes/api.php` | `lib/api.ts` | `LoginTest.php` |
| REQ-AUTH-005 | GET /api/auth/me | `AuthController.php` | `lib/api.ts` | `AuthorizationTest.php` |
| REQ-AUTH-006 | Tela login FE | — | `apps/auth/LoginPage.tsx` | `LoginPage.test.tsx` |

---

## buildings

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-EMP-001 | CRUD buildings | `Builder/BuildingController.php` | `apps/builder/BuildingsPage.tsx`, `BuildingDetailPage.tsx`, `BuildingEditPage.tsx`, `BuilderHome.tsx` | `tests/Feature/Buildings/BuildingTest.php`, `BuilderHome.test.tsx` |
| REQ-EMP-002 | CRUD units | `Builder/UnitController.php` | `components/UnitsTable.tsx`, `UnitCreateDialog.tsx`, `UnitDetailDrawer.tsx` | `BuildingTest.php` |
| REQ-EMP-003 | UnitStatus enum | `app/Enums/UnitStatus.php` | `lib/unit-status.ts` | `BuildingTest.php` |
| REQ-EMP-004 | Flag published | `BuildingController.php` | `BuildingEditForm.tsx` | `BuildingTest.php`, `Public/BuildingTest.php` |
| REQ-EMP-005 | Seeders + testes | `BuildingSeeder.php`, `UnitSeeder.php` | — | `BuildingTest.php`, `Seeders/BuildingMediaSeederTest.php` |
| OPO-6 | Cards de `/buildings` (tipo, uso, torres/quadras, pavimentos, subsolos, faixa de valor, status) + dialog por pavimento/quadra | `Support/BuildingListCard.php`, `BuildingController::index` (`list_card`) | `BuildingsPage.tsx`, `components/BuildingFloorsDialog.tsx`, `lib/building-card.ts` | `BuildingTest.php`, `BuildingsPage.test.tsx` |
| REQ-ENT-001 | Data de entrega por torre no edifício; data única no loteamento e nas casas | `Support/DeliverySchedule.php`, `Support/BuildingDelivery.php`, `Builder/TowerController.php`, `Builder/BuildingController.php` | `DeliveryFields.tsx`, `TowerEditSheet.tsx`, `SubdivisionPage.tsx`, `HouseAndLotPage.tsx` | `DeliveryScheduleTest.php`, `BuildingDeliveryTest.php`, `SubdivisionPage.test.tsx`, `HouseAndLotPage.test.tsx` |
| REQ-ENT-004 | Frase da entrega nos mostruários | `Public/BuildingController.php`, `Support/PublicBuildingList.php`, `Broker/UnitController.php` | `BuildingsPage.tsx`, `BrokerBuildingsPage.tsx`, `sites` cards e ficha | `BuildingDeliveryTest.php`, `BuildingsPage.test.tsx` |

**Torres e mídia** (extensão de buildings):

| Área | BE | FE | Testes |
|------|----|----|--------|
| Torres | `Builder/TowerController.php` | `TowerEditSheet.tsx` | `tests/Feature/Buildings/TowerTest.php` |
| Mídia | `Builder/BuildingMediaController.php` | `BuildingMediaGallery.tsx` | `tests/Feature/Buildings/BuildingMediaTest.php` |

---

## reservations

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-RES-001 | Criar reserva (broker) | `Broker/ReservationController.php` | `BrokerReservationDialog.tsx` | `tests/Feature/Reservations/ReservationTest.php` |
| REQ-RES-002 | Expiração automática | `Services/ReservationExpirationService.php`, `Console/Commands/ExpireReservations.php`, `routes/console.php`, serviço Docker `scheduler` | — | `ReservationTest.php`, `Console/ScheduleRegistrationTest.php` |
| REQ-RES-003 | TTL em config | `config/opim.php` | — | `ReservationTest.php` |
| REQ-RES-004 | ReservationSeeder | `database/seeders/ReservationSeeder.php` | — | `ReservationTest.php` |
| REQ-RES-005 | Pré-reserva (pre-hold) | `PreReservationService.php`, `Broker/ReservationController.php` | `BrokerUnitsDialog.tsx` | `PreReservationTest.php` |
| REQ-RES-006 | Confirmar pre-hold (vincular cliente) | `PreReservationService.php`, `Broker/ReservationController.php` | `BrokerPreHoldDialog.tsx`, `BrokerUnitsDialog.tsx` | `PreReservationTest.php`, `BrokerPreHoldDialog.test.tsx` |
| REQ-RES-007 | Liberar pre-hold | `PreReservationService.php`, `Broker/ReservationController.php` | `BrokerPreHoldDialog.tsx` | `PreReservationTest.php`, `BrokerPreHoldDialog.test.tsx` |
| REQ-RES-008 | Expirar pre-holds | `ExpirePreReservations.php`, `routes/console.php`, serviço Docker `scheduler` | — | `PreReservationTest.php`, `Console/ScheduleRegistrationTest.php` |
| REQ-RES-009 | Polling + toast FE | — | `lib/reservation-polling.ts`, `BrokerUnitsDialog.tsx` | `reservation-polling.test.ts` |

---

## reservation-garage-spots

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-RGS-001 | Pivô `reservation_garage_units` + `Unit::isGarage()` | migration, `Reservation.php`, `Unit.php` | — | `ReservationGarageSpotsTest.php` |
| REQ-RGS-002 | `garage_unit_ids` no pre-hold/store; resposta com `garage_units` | `PreReservationService.php`, `Broker/ReservationController.php`, `ReservationGaragePresenter.php` | `api.ts`, `BrokerUnitsDialog.tsx` | `ReservationGarageSpotsTest.php`, OpenAPI |
| REQ-RGS-003 | Validação mesmo building / garage / available + lock | `ReservationGarageService.php` | — | `ReservationGarageSpotsTest.php` |
| REQ-RGS-004 | Cascata status vagas (hold/cancel/expire/reserved/sold) | `ReservationGarageService` nos services de reserva | — | `ReservationGarageSpotsTest.php` |
| REQ-RGS-005 | Seeds legado + Bosque + ReservationSeeder atrela vaga | `UnitSeeder.php`, `WizardBuildingSeeder.php`, `ReservationSeeder.php` | — | `SEEDS.md`, `WizardBuildingSeederTest.php` |
| REQ-RGS-006 | Picker 0..N; sem Pré-reservar em vaga; exibir no kanban | — | `BrokerUnitsDialog.tsx`, `ReservationKanbanBoard.tsx` | `BrokerUnitsDialog.test.tsx` |

Vaga sem vínculo passou a ser item principal em `REQ-PAV-011`. O picker não oferece reserva para vaga presa.

---

## building-floor-structure

> Spec: `.specs/features/building-floor-structure/spec.md` · Branch: `feature/building-floor-structure` · Status: implementado, sem commit

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-PAV-001 | Hall único no `0`, não removível | `BuildingStructureService.php` | `floor-stack.ts`, `StructureFloorMap.tsx` | `BuildingStructureTest.php`, `floor-stack.test.ts`, `WizardStructureStep.test.tsx` |
| REQ-PAV-002 | Hall sem residencial; loja `101` e vaga `V01` | `BuildingUnitGridService.php`, `FloorStructureRules.php` | `floor-stack.ts`, `StructureFloorMap.tsx` | `BuildingUnitGridTest.php`, `FloorStructureRulesTest.php` |
| REQ-PAV-003 | Subsolo só garagem | `FloorStructureRules.php`, `BuildingStructureService.php` | `floor-stack.ts` | `FloorStructureRulesTest.php`, `BuildingStructureTest.php` |
| REQ-PAV-004 | Sem andar `1`; códigos pelo ordinal | `FloorStructureRules.php` | `floor-stack.ts` | `FloorStructureRulesTest.php`, `floor-stack.test.ts` |
| REQ-PAV-005 | Finalidade pela categoria | `FloorStructureRules.php`, `BuildingStructureService.php` | `floorPurposeOptions`, `StructureFloorMap.tsx` | `FloorStructureRulesTest.php`, `WizardStructureStep.test.tsx` |
| REQ-PAV-006 | Troca de categoria bloqueada | `BuildingController.php` | — | `BuildingTest.php` |
| REQ-PAV-007 | Estoque por pavimento | `FloorGarageStockService.php`, `floor_garage_stocks` | `StructureEditor.tsx`, `StructureFloorMap.tsx` | `BuildingStructureTest.php`, `StructureEditor.test.tsx` |
| REQ-PAV-008 | Sem vaga, vaga presa, restrição | `UnitGarageAssignmentService.php`, `units.role` | `StructureEditor.tsx` | `BuildingUnitGridTest.php`, `UnitGarageAssignmentTest.php` |
| REQ-PAV-009 | Vaga presa fora do estoque livre | `UnitGarageAssignmentService.php`, `ReservationGarageService.php` | — | `BuildingUnitGridTest.php`, `ReservationGarageSpotsTest.php` |
| REQ-PAV-010 | Venda da unidade no estoque | `ReservationGarageService.php` | `BrokerUnitsDialog.tsx` | `ReservationGarageSpotsTest.php`, `BrokerUnitsDialog.test.tsx` |
| REQ-PAV-011 | Vaga sem vínculo como item principal | `ReservationGarageService.php` | `BrokerUnitsDialog.tsx` | `ReservationGarageSpotsTest.php`, `BrokerUnitsDialog.test.tsx` |
| REQ-PAV-012 | Desvincular só se `available` | `UnitGarageController.php` | — | `UnitGarageAssignmentTest.php` |
| REQ-PAV-013 | Um estado por vaga | `unit_garage_assignments`, `reservation_garage_units` | — | `FloorStructureSchemaTest.php`, `ReservationGarageSpotsTest.php` |
| REQ-PAV-014 | Seeds com hall no `0` | `WizardBuildingSeeder.php`, `UnitSeeder.php`, `ReservationSeeder.php` | — | `WizardBuildingSeederTest.php` |

---

## reservation-kanban-queue

> Spec: `.specs/features/reservation-kanban-queue/spec.md` · Branch: `feature/reservation-garage-spots` · Escopo: até proposta

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-RKQ-001 | Dois sinais no card (fila + badge de msgs) | `ReservationPendingReplyService` `unread_messages_count` | `ReservationKanbanBoard.tsx` | `ReservationKanbanQueueTest.php`, `ReservationKanbanBoard.test.tsx` |
| REQ-RKQ-002 | Leitura por user; GET timeline / POST message marca lido | `ReservationMessageReadService`, migration `reservation_message_reads` | `ReservationProgressDialog.tsx` | `ReservationKanbanQueueTest.php` |
| REQ-RKQ-003 | Matriz de fila até proposta (`waiting_on`) | `ReservationTimelineService::resolveWaitingOn` | `resolveKanbanCardCta` | `ReservationKanbanQueueTest.php`, `reservation-kanban.test.ts` |
| REQ-RKQ-004 | `proposal_review` CTA só fila; `reply` só em `pre_hold` | `pendingActionFor*` | `reservation-kanban.ts` | idem |
| REQ-RKQ-005 | Diálogo só no modal de andamento (Kanban) | — | `ReservationsPage`, `BrokerReservationsPage`, `ReservationActionsMenu` | `ReservationActionsMenu.test.tsx` |
| REQ-RKQ-006 | Recusa → cancelada; devolução → mesma coluna, bola corretor | `ReservationProposalService` | Kanban coluna `proposal_review` | `ReservationKanbanQueueTest.php` |

---

## reservation-kanban-post-proposal

> Spec: `.specs/features/reservation-kanban-post-proposal/spec.md` · Branch: `docs/kanban-dono-da-bola-colunas` · Escopo: Formalização → Vendida (matriz H–S)

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-RKP-001 | Dois sinais independentes nestas colunas | `waiting_on` + `unread_messages_count` | `resolveKanbanCardCta` + badge | `ReservationKanbanPostProposalTest.php`, `reservation-kanban.test.ts` |
| REQ-RKP-002 | Porta de Formalização (sem sinal até PDF ambos) | `Reservation::canSubmitDepositProof`, `returnSigned` | `BrokerReturnSignedProposalDialog` | `ReservationKanbanPostProposalTest.php`, `ProposalFormalizationTest.php` |
| REQ-RKP-003 | Docs & Sinal sequencial; `Emitir` na mesma coluna | `pendingActionFor*` `issue_contract` | allowlist `docs_deposit` | `ReservationKanbanPostProposalTest.php` |
| REQ-RKP-004 | CTA verbo × “Aguardando X”; sem “Aguardando você” | `pending_action` | `resolveKanbanCardCta` | `reservation-kanban.test.ts` |
| REQ-RKP-005 | Testemunha da vez (`waiting_on=witness`) | `resolveWaitingOn` | `WAITING_LABEL.witness` | `ReservationKanbanPostProposalTest.php`, `ReservationWaitingStatus.test.tsx` |
| REQ-RKP-006 | Sinal atrasado: bola no corretor + alerta | overdue não zera `waiting_on` | alerta no card | `ReservationKanbanPostProposalTest.php`, `ReservationKanbanBoard.test.tsx` |
| REQ-RKP-007 | Vendida/Cancelada sem CTA de fila | `waiting_on=null` | CTA `null` | `ReservationKanbanPostProposalTest.php`, `reservation-kanban.test.ts` |
| REQ-RKP-008 | Builder sem gestão/vez: sem CTA interativo | `pendingActionForBuilder` | verbo só com `needs_action` | `ReservationKanbanPostProposalTest.php` |

---

## reservation-witness-permission

> Spec: `.specs/features/reservation-witness-permission/spec.md` · Branch: `docs/kanban-dono-da-bola-colunas`

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-WIT-001 | Catálogo `reservations.witness` / Pode ser testemunha | `BuilderPermissions.php` | `lib/builder-permissions.ts`, `TeamPage.tsx` | `TeamTest.php` |
| REQ-WIT-002 | Candidatos só com a permission | `ReservationContractCompletionService::witnessCandidates` | seletor existente | `ReservationWitnessTest.php` |
| REQ-WIT-003 | Atribuição 422 sem a permission | `assertTeamMember` | — | `ReservationWitnessTest.php` |
| REQ-WIT-004 | Slot assina após revoke | `ReservationPolicy::signAsWitness` | — | `ReservationWitnessTest.php` |

---

## reservation-progress-flex

> Spec: `.specs/features/reservation-progress-flex/spec.md` · Branch: `feature/reservation-progress-flex` · Status: **Entrega 4 done**

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-RPF-001 | Pré-hold sem cliente 10 min | `PreReservationService.php` | — | `PreReservationTest.php` |
| REQ-RPF-002 | Cliente inicia hold 48h | `PreReservationService::attachClient` | dialog prazo | `PreReservationTest.php` |
| REQ-RPF-003 | 48h sem avanço → cancel + `expired` | `ReservationHoldService::expireStalled` | — | `PreReservationTest.php` |
| REQ-RPF-004 | Sinal na pré-reserva → `reserved` | `ReservationDepositService.php` | `BrokerDepositProofDialog.tsx` | `ReservationHoldTest.php` |
| REQ-RPF-005 | Proposta segura (TTL nulo) | `ReservationProposalService::submit` | — | `ReservationProposalTest.php` |
| REQ-RPF-006 | Gestor estende prazo | `ReservationHoldController::extend` | `BuilderExtendHoldDialog.tsx` | `ReservationHoldTest.php`, `BuilderExtendHoldDialog.test.tsx` |
| REQ-RPF-007 | Gestor força queda | `ReservationHoldController::drop` | `BuilderDropHoldDialog.tsx` | `ReservationHoldTest.php`, `BuilderDropHoldDialog.test.tsx` |
| REQ-RPF-008 | Aceite sem TTL de sinal | `ReservationProposalService::accept` | — | `ReservationProposalTest.php` |
| REQ-RPF-009 | Actions na timeline | `ReservationTimelineService.php` | `ReservationTimeline.tsx`, `ReservationProgressDialog.tsx` | `ReservationTimelineTest.php`, `ReservationTimeline.test.tsx` |
| REQ-RPF-010 | Proposta comercial única por construtora | `CommercialProposalTemplate.php`, `ProposalTemplate.php`, `ProposalIssueService.php`, `Broker/ReservationProposalTemplateController.php`, `Support/ProposalModuleMarkdown.php`, `Support/ProposalCommercialTerms.php` | `apps/broker/components/BrokerReservationDialog.tsx`, `apps/broker/components/ProposalTermsFields.tsx`, `apps/broker/components/ProposalPartyFields.tsx` | `ProposalTemplateTest.php`, `BrokerProposalTemplateTest.php`, `BrokerReservationDialog.test.tsx`, `ProposalModuleMarkdownTest.php`, `ReservationProposalTest.php` |
| REQ-RPF-011 | PDF da proposta + aceite com upload assinado | `ProposalIssueService.php`, `ProposalIssueController.php`, `ReservationProposalService::accept` | `BuilderProposalDecisionPanel.tsx` | `ProposalIssueTest.php`, `BuilderProposalDecisionPanel.test.tsx` |
| REQ-RPF-012 | Devolução única (PDF ambas + sinal opcional) | `ReservationProposalService::returnSigned` | `BrokerReturnSignedProposalDialog.tsx`, `ReservationProgressDialog.tsx` | `ProposalFormalizationTest.php`, `BrokerReturnSignedProposalDialog.test.tsx` |
| REQ-RPF-013 | Contrato sequencial + invariante de `sold` | `ReservationContractCompletionService.php`, `Builder/ReservationWitnessController.php`, `ReservationTimelineService.php` | `BuilderSignedContractDialog.tsx`, `BuilderWitnessSignDialog.tsx`, `BuilderMarkSoldDialog.tsx`, `ReservationProgressDialog.tsx` | `ReservationWitnessTest.php`, `ReservationContractCompletionTest.php`, `BuilderSignedContractDialog.test.tsx`, `BuilderWitnessSignDialog.test.tsx`, `BuilderMarkSoldDialog.test.tsx` |
| REQ-RPF-014 | Testemunhas = equipe do tenant, por reserva | `ReservationWitness.php`, `reservation_witnesses` | `BuilderSignedContractDialog.tsx` | `ReservationWitnessTest.php` |
| REQ-RPF-015 | Badge de ação pendente no card e no menu | `ReservationPendingReplyService.php` (`pending-actions-count`) | `ReservationPendingActionBadge.tsx`, `ReservationsPage.tsx`, `BrokerReservationsPage.tsx`, `BuilderDashboardShell.tsx`, `BrokerDashboardShell.tsx`, `use-reservation-nav-badge.ts` | `ReservationPendingActionTest.php`, `ReservationPendingActionBadge.test.tsx`, `ReservationsPage.test.tsx`, `BrokerReservationsPage.test.tsx` |
| REQ-RPF-016 | Kanban 7 colunas; drag validado; dialog central | `ReservationKanbanService.php`, `ReservationKanbanColumn.php`, `Builder/ReservationKanbanController.php`, `Broker/ReservationKanbanController.php` | `ReservationKanbanBoard.tsx`, `ReservationHoldCountdown.tsx`, `ReservationProgressDialog.tsx`, `ReservationsPage.tsx`, `BrokerReservationsPage.tsx` | `ReservationKanbanTest.php`, `ReservationKanbanBoard.test.tsx`, `reservation-hold-countdown.test.ts`, `ReservationProgressDialog.test.tsx`, `ReservationsPage.test.tsx`, `BrokerReservationsPage.test.tsx` |
| REQ-RPF-017 | Gestor vê todas; corretor só as suas | `Builder/ReservationController.php` (tenant + gestor), `Broker/ReservationController.php` (`broker_id`) | `ReservationsPage.tsx`, `BrokerReservationsPage.tsx` | `ReservationKanbanTest.php`, `Builder/ReservationTest.php`, `ReservationTest.php` |

---

## reservation-progress-column-modal

> Spec: `.specs/features/reservation-progress-column-modal/spec.md` · Fonte: `docs/discovery/resumo-modal-andamento-por-coluna.md` · Status: **in_progress**

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-RPC-001 | Layout 60/40 com chat embutido | — | `ReservationProgressDialog.tsx`, `ReservationChatPanel.tsx` | `ReservationProgressDialog.test.tsx`, `ReservationMessagesDialog.test.tsx` |
| REQ-RPC-002 | Sem esteira de etapas de outras colunas | — | `ReservationTimeline.tsx` | `ReservationTimeline.test.tsx` |
| REQ-RPC-003 | Painéis/CTAs filtrados pela coluna | — | `reservation-kanban.ts`, `ReservationProgressDialog.tsx` | `reservation-kanban.test.ts`, `ReservationProgressDialog.test.tsx` |
| REQ-RPC-004 | Zona de arquivos sempre visível | — | `ReservationTimeline.tsx` | `ReservationTimeline.test.tsx` |
| REQ-RPC-005 | Chat leitura na cancelada | — | `ReservationChatPanel.tsx`, `ReservationProgressDialog.tsx` | `ReservationMessagesDialog.test.tsx` |

---

## reservation-timeline

> Spec: `.specs/features/reservation-timeline/spec.md` · Design: `design.md` · Status: **Fases A–D implementadas**

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-RTL-001..004 | Pré-reserva + diálogo no timeline | `ReservationTimelineService.php`, controllers timeline | `ReservationTimeline.tsx`, `ReservationProgressDialog.tsx` | `ReservationTimelineTest.php`, `ReservationTimeline.test.tsx` |
| REQ-RTL-024..028 | GET timeline API + UI | `Broker/ReservationTimelineController.php`, `Builder/ReservationTimelineController.php` | `BrokerReservationsPage.tsx`, `ReservationsPage.tsx`, `ReservationSituation.tsx`, `ReservationWaitingStatus.tsx`, `reservation-step-greens.ts` | `ReservationTimelineTest.php`, `ReservationSituation.test.tsx`, `ReservationWaitingStatus.test.tsx` |
| REQ-RTL-029 | Eventos append-only | `ReservationTimelineEvent.php`, hooks em services | — | `ReservationTimelineTest.php` |
| REQ-RTL-005..012 | Proposta + anexos + decisão gestor | `ReservationProposalService.php`, controllers proposal, unique ativo `reservations_active_unit_unique` | `BrokerReservationDialog.tsx` (timeline), `BuilderProposalDecisionPanel.tsx`, `ProposalDecisionAlert.tsx` | `ReservationProposalTest.php`, `ProposalDecisionAlert.test.tsx`, `BuilderProposalDecisionPanel.test.tsx` |
| REQ-RTL-013..017 | Sinal + comprovante + alerta 48h | `ReservationDepositService.php`, `ReservationAttachment.php`, `CheckDepositWindows.php`, controllers deposit | `BrokerDepositProofDialog.tsx`, `BuilderDepositProofApprovalPanel.tsx`, `ReservationAttachmentField.tsx` | `ReservationDepositTest.php` |
| REQ-RTL-018..023 | Contrato + venda + anexos no andamento | `ReservationContractDataService.php`, `ReservationContractCompletionService.php`, `Broker/ReservationContractSignedController.php`, `Builder/ReservationContractSignedController.php`, `Builder/ReservationContractValidateController.php` | `BrokerContractDataDialog.tsx`, `BrokerGovSignatureDialog.tsx`, `BrokerSignedContractDialog.tsx`, `BuilderSignedContractDialog.tsx`, `BuilderMarkSoldDialog.tsx`, `BuilderContractValidatePanel.tsx`, `ReservationTimeline.tsx` | `ReservationContractDataTest.php`, `ReservationContractCompletionTest.php`, `BrokerGovSignatureDialog.test.tsx`, `BrokerSignedContractDialog.test.tsx`, `BuilderSignedContractDialog.test.tsx`, `BuilderMarkSoldDialog.test.tsx`, `BuilderContractValidatePanel.test.tsx` |

Emissão de PDF (override de REQ-RTL-018: corretor **vê/baixa** o PDF): ver **builder-contracts** abaixo.

---

## builder-contracts

> Spec: `.specs/features/builder-contracts/spec.md` · Design: `design.md` · Status: **implementado** (catálogo + emissão PDF; GOV fora)

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-CTR-001 | Menu Contratos | — | `config/dashboard-nav.tsx`, `App.tsx` `/contracts`, `BuilderDashboardShell.tsx` | `dashboard-nav.test.ts`, `BuilderDashboardShell.test.tsx` |
| REQ-CTR-002 | `contracts.manage` (CRUD); emitir usa `reservations.cancel` | `BuilderPermissions.php`, `ContractTemplatePolicy.php`, `ReservationPolicy::issueContract` | `lib/builder-permissions.ts` | `TeamTest.php` |
| REQ-CTR-003 | CRUD modelos por tenant | `Builder/ContractTemplateController.php`, `Models/ContractTemplate.php` | `apps/builder/ContractsPage.tsx`, `lib/api.ts` | `ContractTemplateTest.php`, `ContractsPage.test.tsx` |
| REQ-CTR-004 | Editor Markdown + inserção `{{slug}}` | — | `ContractsPage.tsx` (textarea + legenda) | `ContractsPage.test.tsx` |
| REQ-CTR-005 | Variáveis do sistema | `Support/ContractSystemVariables.php`, `GET /contract-variables` | `ContractsPage.tsx` | `ContractVariableTest.php` |
| REQ-CTR-006 | Custom + placeholder desconhecido obrigatório na emissão | `ContractVariableResolver.php` | `BuilderIssueContractDialog.tsx` | `ContractVariableTest.php`, `ContractIssueTest.php` |
| REQ-CTR-007 | Inativo some da lista de emitir | `ContractIssueService.php` | dialog de emissão | `ContractIssueTest.php` |
| REQ-CTR-008 | Emitir PDF + evento + status | `ContractIssueService.php`, `ContractPdfRenderer.php`, `Builder/ContractIssueController.php` | `BuilderIssueContractDialog.tsx`, `ReservationProgressDialog.tsx` | `ContractIssueTest.php`, `ContractPdfRendererTest.php`, `BuilderIssueContractDialog.test.tsx` |
| REQ-CTR-009 | Reemitir até assinado (substitui PDF) | `ContractIssueService.php` | label **Reemitir contrato** | `ContractIssueTest.php`, `ReservationTimeline.test.tsx` |
| REQ-CTR-010 | `units.frozen_price_brl` na emissão | migration `add_contract_issue_columns`, `ContractIssueService.php` | campo valor final no dialog | `ContractIssueTest.php` |
| REQ-CTR-011 | Corretor vê/baixa PDF | `ReservationTimelineService` (attachment visível) | `ReservationTimeline.tsx`, `ReservationAttachmentPreview.tsx` | `ReservationTimelineTest.php` |
| REQ-CTR-012 | Download autenticado | attachment existente | — | `ReservationTimelineTest.php` |
| REQ-CTR-013 | Testes + OpenAPI + seed | `ContractTemplateSeeder.php`, `docs/api/openapi.yaml` | — | Pest + Vitest acima |

---

## builder-reservations

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-BLD-RES-001 | Nav Reservas builder | — | `config/dashboard-nav.tsx`, `BuilderDashboardShell.tsx` | `ReservationsPage.test.tsx` |
| REQ-BLD-RES-002 | Listagem builder | `Builder/ReservationController.php` | `apps/builder/ReservationsPage.tsx` | `tests/Feature/Builder/ReservationTest.php` |
| REQ-BLD-RES-003 | Cancelar + mensagens | `Builder/ReservationController.php`, `ReservationCancellationService.php`, `Builder/ReservationMessageController.php` | `ReservationCancelDialog.tsx`, `ReservationMessagesDialog.tsx`, `ReservationChatButton.tsx`, `ReservationActionsMenu.tsx` | `Builder/ReservationTest.php`, `AuthorizationTest.php`, `ReservationCancelDialog.test.tsx`, `ReservationMessagesDialog.test.tsx`, `ReservationChatButton.test.tsx`, `ReservationActionsMenu.test.tsx` |
| REQ-BLD-RES-004 | observations na criação | `Broker/ReservationController.php` | `BrokerReservationDialog.tsx` | `ReservationTest.php` |
| REQ-BLD-RES-005 | Thread broker | `Broker/ReservationMessageController.php` | `BrokerReservationsPage.tsx` | `Builder/ReservationTest.php` |
| REQ-BLD-RES-006 | Listagem broker | `Broker/ReservationController.php` | `BrokerReservationsPage.tsx` | `ReservationTest.php` |
| REQ-BLD-RES-007 | Badge pending-actions (inclui reply) | `pendingActionsCount` / `pendingRepliesCount` | `BuilderDashboardShell.tsx`, `BrokerDashboardShell.tsx`, `ReservationPendingActionBadge.tsx` | `ReservationPendingActionTest.php`, `BrokerReservationsPage.test.tsx` |

---

## broker-invites

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-CONV-001 | Criar convite | `Builder/BrokerInviteController.php` | `apps/builder/InvitesPage.tsx` | `tests/Feature/Broker/InviteTest.php` |
| REQ-CONV-002 | Aceitar convite | `Broker/BrokerInviteController.php` | `apps/broker/InviteAcceptPage.tsx` | `InviteTest.php` |
| REQ-CONV-003 | unit_access (legado) | `Models/UnitAccess.php` | — | `InviteTest.php` |
| REQ-CONV-004 | Rotas broker sem tenant scope | `routes/api.php` (grupo broker) | — | `InviteTest.php` |
| REQ-CONV-005 | Seeders | `BrokerInviteSeeder.php`, `UnitAccessSeeder.php`, `BuildingAccessSeeder.php` | — | — |
| REQ-CONV-006 | broker_tenants no aceite | `BrokerInviteService.php` | — | `InviteTest.php` |
| REQ-CONV-007 | building_access | `Builder/BuildingAccessController.php` | `InvitesPage.tsx` | `tests/Feature/Broker/BuildingAccessTest.php` |
| REQ-CONV-008 | Registro no aceite | `Broker/BrokerInviteController.php` | `InviteAcceptPage.tsx` | `InviteTest.php` |
| REQ-CONV-009 | E-mail + invite_url | `Mail/BrokerInviteMail.php` | — | `InviteTest.php` |
| REQ-CONV-010 | UI /invites | — | `InvitesPage.tsx` | `InvitesPage.test.tsx` |
| REQ-CONV-011 | UI /invite/:token | — | `InviteAcceptPage.tsx` | `InviteAcceptPage.test.tsx` |

---

## broker-dashboard

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-BRK-DASH-001 | Nav corretor | — | `dashboard-nav.tsx`, `BrokerDashboardShell.tsx` | — |
| REQ-BRK-DASH-002 | Overview KPIs mock | — | `BrokerOverviewPage.tsx` | — |
| REQ-BRK-DASH-003 | Cards + dialogs | `Broker/UnitController.php` | `BrokerBuildingsPage.tsx`, `BrokerUnitsDialog.tsx` | — |
| REQ-BRK-CLI-001 | CRUD clientes + busca por nome (`q`, a partir de 3 letras) | `Broker/ClientController.php`, `BrokerClient.php` | `BrokerClientsPage.tsx`, `whatsapp-phone-input.tsx` | `tests/Feature/Broker/ClientTest.php`, `BrokerClientsPage.test.tsx`, `whatsapp-phone-input.test.tsx` |
| REQ-BRK-CLI-002 | Cliente inline na reserva e na pré-reserva | — | `BrokerReservationDialog.tsx`, `BrokerPreHoldDialog.tsx`, `whatsapp-phone-input.tsx` | `BrokerReservationDialog.test.tsx`, `BrokerPreHoldDialog.test.tsx` |
| REQ-BRK-RES-001 | Reserva com client_id | `Broker/ReservationController.php` | `BrokerReservationDialog.tsx` | `ReservationTest.php` |
| REQ-BRK-RES-002 | Acesso via BuildingAccess ou UnitAccess | `BrokerUnitAccessService.php` | — | `BuildingAccessTest.php` |
| REQ-BRK-RES-003 | Cancelamento pelo corretor | `Broker/ReservationController.php`, `ReservationCancellationService.php` | `ReservationCancelDialog.tsx`, `BrokerUnitsDialog.tsx`, `BrokerReservationsPage.tsx` | `ReservationTest.php`, `ReservationCancelDialog.test.tsx`, `BrokerUnitsDialog.test.tsx` |

---

## builder-team

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-TEAM-001 | Catálogo permissions | `app/Support/BuilderPermissions.php` | `lib/builder-permissions.ts` | `AuthorizationTest.php` |
| REQ-TEAM-002 | SetPermissionsTeamId | `SetPermissionsTeamId.php` | — | `AuthorizationTest.php` |
| REQ-TEAM-003 | CRUD /api/builder/team | `Builder/TeamMemberController.php` | `apps/builder/TeamPage.tsx` | `tests/Feature/Builder/TeamTest.php` |
| REQ-RDP-008 | Config de assinatura por tenant | `Builder/SignatureSettingsController.php` | `SignatureSettingsForm.tsx` | `Builder/SignatureSettingsTest.php` |
| REQ-RDP-006 | Aceite envia a proposta ao ZapSign | `ProposalSignatureService.php`, `ZapSign/ZapSignClient.php` | `BuilderProposalDecisionPanel.tsx` | `Reservations/ProposalSignatureTest.php` |
| REQ-RDP-007 | Link de assinatura por WhatsApp e e-mail, com lembrete às 8h | `SignatureLinkNotifier.php`, `WhatsAppCloudApiService.php`, `RemindProposalSignatures.php`, `ContractSignatureService.php` | `ProposalSignatureResend.tsx` | `Reservations/ProposalSignatureLinkTest.php`, `Reservations/ProposalSignatureReminderTest.php`, `Reservations/ContractSignatureLinkTest.php` |
| REQ-RDP-009 | Sinal PIX ou bem no snapshot da proposta | `ProposalSignatureService.php`, `ReservationProposal.php` | `BrokerReservationDialog.tsx` | `Reservations/ProposalDepositKindTest.php` |
| REQ-RDP-010 | Contrato no ZapSign com dados do cliente e testemunhas da reserva | `ContractIssueService.php`, `ContractSignatureService.php`, `SendContractToZapSign.php`, `ReservationContractCompletionService.php` | `BuilderIssueContractDialog.tsx`, `BuilderMarkSoldDialog.tsx` | `Reservations/ContractSignatureTest.php`, `Reservations/ContractSaleTest.php` |
| REQ-TEAM-004 | Cancelar reserva builder | `Builder/ReservationController.php` | `ReservationsPage.tsx` | `Builder/ReservationTest.php` |
| REQ-TEAM-005 | Policies + /me permissions | Policies em `app/Policies/`, `AuthController.php` | `hooks/use-builder-permissions.ts` | `AuthorizationTest.php` |
| REQ-TEAM-006 | UI /team | — | `TeamPage.tsx` | `TeamTest.php` |

---

## admin-tenants

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-ADM-001 | Listar tenants | `Admin/TenantController.php` | `apps/admin/TenantsPage.tsx` | `tests/Feature/Admin/TenantTest.php` |
| REQ-ADM-002 | CRUD tenant | `Admin/TenantController.php` | `TenantEditPage.tsx` | `TenantTest.php` |
| REQ-ADM-003 | Apenas admin | `EnsureAdmin.php` | `ProfileGuard.tsx` | `TenantTest.php` |
| REQ-ADM-004 | Admin UI | — | `AdminHome.tsx`, `TenantsPage.tsx` | `AdminHome.test.tsx`, `TenantsPage.test.tsx` |
| REQ-ADM-005 | Editar name/slug/active | `TenantController.php` | `TenantEditPage.tsx` | `TenantEditPage.test.tsx` |
| REQ-ADM-006 | Impersonate | `TenantController.php`, `AuthController.php` | `TenantImpersonateDialog.tsx`, `ImpersonatePage.tsx` | `TenantImpersonationTest.php` |
| REQ-ADM-007 | Criar tenant cria admin da construtora e envia link para definir senha | `TenantController.php`, `TenantAdminInviteService.php`, `TenantAdminSetupController.php` | `TenantsPage.tsx`, `TenantAdminSetupPage.tsx` | `TenantAdminInviteTest.php`, `TenantsPage.test.tsx`, `TenantAdminSetupPage.test.tsx` |

---

## public-portal

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-PUB-001 | GET public buildings | `Public/BuildingController.php` | `PublicHome.tsx` | `tests/Feature/Public/BuildingTest.php` |
| REQ-PUB-002 | Sem auth | `routes/api.php` (grupo public) | — | `BuildingTest.php` |
| REQ-PUB-003 | Frontend www | — | `apps/public/` | `PublicHome.test.tsx` |
| REQ-PUB-004 | SEO meta | `BuildingController.php` | `PublicHome.tsx` | — |
| REQ-PUB-005 | Deploy diadimoveis.com.br | — | — | deferred |
| REQ-PUB-006 | cheapest_unit | `Public/BuildingController.php` | `BuildingCard.tsx` | `BuildingTest.php` |
| REQ-PUB-007 | cover_image | `Support/BuildingCoverImage.php` | `BuildingCard.tsx` | `BuildingTest.php` |
| REQ-PUB-008 | Layout hero/header/footer | — | `PublicLayout.tsx`, `PublicHero.tsx` | — |
| REQ-PUB-011 | Catálogo público de construtoras | `Public/BuilderController.php` | `sites/src/pages/construtoras/` | `tests/Feature/Public/BuilderCatalogTest.php` |
| REQ-PUB-012 | Corretor pede o empreendimento no site modelo e confirma o acesso por e-mail | `Services/BrokerBuildingRequestService.php`, `Services/BrokerEmailConfirmationService.php`, `Public/BrokerAccountController.php`, `Public/BrokerEmailConfirmationController.php`, `Broker/BuildingRequestController.php`, `Builder/BuildingRequestController.php` | `sites/src/scripts/modelo-access.ts`, `apps/broker/JoinAcceptPage.tsx`, `apps/builder/components/PendingBrokersSection.tsx`, `lib/auth-token.ts` | `tests/Feature/Public/BrokerBuildingRequestTest.php`, `tests/Feature/TenantBrokerInviteLinkTest.php` |

---

## subdomain-portals

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-SUB-001–006 | Subdomínios + rotas raiz | `config/cors.php` | `lib/profile.ts`, `App.tsx`, `ProfileGuard.tsx` | `profile.test.ts`, `ProfileGuard.test.tsx` |
| REQ-SUB-007 | CORS | `config/cors.php` | — | `tests/Feature/Api/CorsTest.php` |
| REQ-SUB-008–009 | VITE_API_URL + env | `docker-compose.yml`, `.env.example` | `lib/api.ts` | — |
| REQ-SUB-010 | Testes Vitest host | — | `lib/profile.test.ts` | idem |
| REQ-SUB-011 | Paths legados | — | `LegacyPathNotice.tsx` | `App.test.tsx` |
| REQ-SUB-012 | Deploy produção DNS | — | — | deferred |

---

## frontend-shell

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-FE-001 | shadcn preset | — | `frontend/components.json` | — |
| REQ-FE-002 | Layout shell | — | `components/layout/DashboardShell.tsx` | — |
| REQ-FE-003 | Rotas por perfil | — | `App.tsx` | `App.test.tsx` |
| REQ-FE-004 | shadcn via CLI | — | `components/ui/` | — |
| REQ-FE-005 | components.json versionado | — | `frontend/components.json` | — |

---

## building-wizard

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-WIZ-001 | Wizard de criação em 4 steps; edição posterior nas telas atuais | `BuildingController.php`, `UnitController.php` | `BuildingWizardPage.tsx`, `BuildingEditForm.tsx`, `UnitDetailDrawer.tsx`, `UnitCreateDialog.tsx` | `BuildingWizardPage.test.tsx`, `BuildingEditForm.test.tsx`, `UnitDetailDrawer.test.tsx`, `UnitCreateDialog.test.tsx` |
| REQ-WIZ-002 | Step 1 nome + endereço / ViaCEP | `BuildingController.php`, `CepController.php`, `ViaCepClient.php` | `BuildingWizardPage.tsx`, `BuildingWizardIdentityStep.tsx`, `BuildingEditForm.tsx` | `BuildingTest.php`, `CepLookupTest.php`, `BuildingWizardPage.test.tsx`, `BuildingEditForm.test.tsx` |
| REQ-WIZ-003 | Persistência por step (rascunho) | `buildings.wizard_step` | `/buildings/new`, `/buildings/:id/wizard` | `BuildingWizardPage.test.tsx` |
| REQ-WIZ-004 | Step 2 torres + andares (substituído pelo editor em pilha) | `BuildingStructureController.php`, `BuildingStructureService.php`, `Floor.php` | `StructureEditor.tsx` | `BuildingStructureTest.php`, `BuildingWizardPage.test.tsx`, `StructureEditor.test.tsx` |
| REQ-WIZ-005 | Códigos `101…` / grade de unidades | `BuildingUnitGridController.php`, `BuildingUnitGridService.php` | `lib/floor-stack.ts` | `BuildingUnitGridTest.php`, `floor-stack.test.ts` |
| REQ-WIZ-006 | Exceção no andar | `BuildingUnitGridService.php` | `lib/floor-stack.ts`, `StructureEditor.tsx` | `floor-stack.test.ts`, `StructureEditor.test.tsx` |
| REQ-WIZ-007 | Tipo do andar residencial/comercial | `floors.kind` | `StructureEditor.tsx` | `BuildingUnitGridTest.php`, `floor-stack.test.ts` |
| REQ-WIZ-008 | Ficha da unidade (áreas, cômodos, preço-base) | migration `add_building_defaults_and_unit_specs`, `UnitController.php` | `UnitDetailDrawer.tsx`, `UnitCreateDialog.tsx`, `UnitSpecFields.tsx` | `BuildingTest.php`, `UnitDetailDrawer.test.tsx`, `UnitCreateDialog.test.tsx` |
| REQ-WIZ-009 | Defaults do empreendimento (herança por NULL + união de adicionais) | `AmenityAssignmentService.php`, `AmenityPresentation.php`, `BuildingController.php`, `UnitController.php` | `BuildingDefaultsCard.tsx`, `BuildingEditForm.tsx` | `BuildingTest.php`, `BuildingAmenityTest.php`, `BuildingEditForm.test.tsx` |
| REQ-WIZ-010 | Catálogo fechado de adicionais (admin) | `Admin/AmenityController.php`, `Builder/AmenityController.php`, `Amenity.php` | `AmenitiesPage.tsx` | `AmenityTest.php`, `AmenitiesPage.test.tsx` |
| REQ-WIZ-011 | Preço sempre INCC-M (cálculo na leitura) | `UnitPriceCalculator.php`, `AmenityPresentation.php`, `BrokerUnitSerializer.php`, `Public/BuildingController.php`, `Builder/InccIndexController.php` | `unit-listing.ts`, `incc-price.ts`, `StructureFloorMap.tsx`, `BrokerUnitsDialog.tsx`, `PublicUnitList.tsx`, `BuildingCard.tsx`, `sites/src/pages/empreendimentos/[slug].astro` | `UnitPriceCalculatorTest.php`, `BuildingPriceCalculationTest.php`, `incc-price.test.ts`, `unit-listing.test.ts`, `BrokerUnitsDialog.test.tsx`, `PublicUnitList.test.tsx`, `BuildingCard.test.tsx` |
| REQ-WIZ-012 | Tabela INCC-M (fonte do cálculo) | `InccIndex.php`, `BcbInccClient.php`, `FetchInccIndex.php`, `InccIndexSeeder.php`, `Builder/InccIndexController.php` | `WizardStructureStep.tsx` | `InccIndexTest.php`, `FetchInccIndexTest.php` |
| REQ-WIZ-013 | Admin CRUD INCC + hint BCB | `Admin/InccIndexController.php`, `BcbInccClient.php` | `InccIndicesPage.tsx` | `InccIndexTest.php`, `InccIndicesPage.test.tsx` |
| REQ-WIZ-014 | Step 4 mídia, descritivo e IA | `BuildingDescriptionController.php`, `BuildingDescriptionGenerator.php` | `BuildingWizardMediaStep.tsx`, `BuildingMediaGallery.tsx` | `GenerateDescriptionTest.php`, `BuildingWizardPage.test.tsx` |
| REQ-WIZ-015 | Publicar exige unidade `available` com preço | `BuildingController.php` | `BuildingWizardPage.tsx` | `BuildingTest.php`, `BuildingWizardPage.test.tsx` |
| REQ-WIZ-016 | APIs broker/público expõem preço calculado | `BrokerUnitSerializer.php`, `Public/BuildingController.php` | `unit-listing.ts`, `BrokerUnitsDialog.tsx`, `PublicUnitList.tsx`, `BuildingCard.tsx`, `sites/` | `BuildingPriceCalculationTest.php`, `unit-listing.test.ts`, `BrokerUnitsDialog.test.tsx`, `PublicUnitList.test.tsx` |
| REQ-WIZ-017 | Pest + OpenAPI + Vitest + seeds/factories | `WizardBuildingSeeder.php`, `InccIndexSeeder.php`, `AmenitySeeder.php` | wizard + admin + broker/público | `docs/api/openapi.yaml` + testes T-01…T-19; `WizardBuildingSeederTest.php` |

---

## building-wizard-redesign

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-WZR-001 | Wizard de criação em 3 steps | `BuildingController.php` (`wizard_step`) | `BuildingWizardPage.tsx`, `BuildingWizardProvider.tsx` | `BuildingWizardPage.test.tsx` |
| REQ-WZR-002 | Andar 0/negativos + códigos `101`/`L01`/`S1-01` | `UnitCode.php`, `floors.number` signed | `lib/floor-stack.ts` | `BuildingUnitGridTest.php`, `floor-stack.test.ts`, `WizardBuildingSeederTest.php` |
| REQ-WZR-003 | `FloorKind::Garage` | `FloorKind.php` | `FloorKind` em `api.ts` | `BuildingStructureTest.php`, `floor-stack.test.ts` |
| REQ-WZR-004 | Andar-espelho + clonagem por faixa | `towers.reference_floor` | `cloneMirror`, `StructureEditor.tsx` (`MirrorPanel`) | `floor-stack.test.ts`, `StructureEditor.test.tsx` |
| REQ-WZR-005 | Exceções preservadas na reclonagem | `floors.customized` | `markException`/`resetFloor`, `MirrorPanel` | `floor-stack.test.ts`, `StructureEditor.test.tsx`, `WizardBuildingSeederTest.php` |
| REQ-WZR-006 | Vaga = unit em andar `garage` | `BuildingUnitGridService.php` | esqueleto + `unitGridPayload`, `GaragePanel` | `BuildingUnitGridTest.php`, `floor-stack.test.ts`, `StructureEditor.test.tsx`, `WizardBuildingSeederTest.php` |
| REQ-WZR-007 | Campos enxutos no wizard; ficha + defaults na edição | — | `StructureEditor.tsx`, `BuildingDefaultsCard.tsx`, `UnitDetailDrawer.tsx` | `BuildingWizardPage.test.tsx`, `BuildingEditForm.test.tsx`, `UnitDetailDrawer.test.tsx` |
| REQ-WZR-008 | Editor visual em pilha | — | `StructureEditor.tsx`, `WizardStructureStep.tsx` | `StructureEditor.test.tsx`, `WizardStructureStep.test.tsx`, `BuildingWizardPage.test.tsx` |
| REQ-WZR-009 | Persistência por step / rascunho retomável (`wizard_step` 1–3) | `BuildingController.php`, `BuildingStructureService.php`, `BuildingUnitGridService.php` | `BuildingWizardProvider.tsx` | `BuildingWizardPage.test.tsx` |
| REQ-WZR-010 | Validações: min 1 unidade/andar; publish exige preço; PUT só em rascunho | `BuildingStructureService.php`, `BuildingUnitGridService.php`, `BuildingController.php` | — | `BuildingStructureTest.php`, `BuildingUnitGridTest.php`, `BuildingTest.php` |
| REQ-WZR-011 | Pest + OpenAPI + Vitest + seed demo (garagem/térreo/clone) | `WizardBuildingSeeder.php` | wizard + `StructureEditor` | `docs/api/openapi.yaml`, `WizardBuildingSeederTest.php`, `StructureEditor.test.tsx` |

---

## user-activity-log

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-LOG-001 | Tabela append-only `user_activity_events` | `UserActivityEvent.php`, migration `create_user_activity_events_table` | — | `UserActivityLoggerTest.php` |
| REQ-LOG-002 | Action + frase PT-BR + old/new | `UserActivityLogger.php`, `UserActivityAction.php` | — | `UserActivityLoggerTest.php` |
| REQ-LOG-003 | Catálogo v1 no ponto da mutação | `UserActivityCatalog.php`, `ReservationTimelineService.php`, `Admin/TenantController.php` | — | `BrokerActivityRecordingTest.php`, `BuilderActivityRecordingTest.php`, `TenantTest.php` |
| REQ-LOG-004 | Login / logout / login falho | `AuthController.php` | — | `LoginTest.php` |
| REQ-LOG-005 | Impersonate start/stop e mutação nos dois logs | `AuthController.php`, `UserActivityLogger.php` | — | `TenantImpersonationTest.php` |
| REQ-LOG-006 | GET broker activity | `Broker/ActivityController.php`, `UserActivityQuery.php` | `broker/ActivityPage.tsx` | `BrokerActivityTest.php`, `broker/ActivityPage.test.tsx` |
| REQ-LOG-007 | GET builder activity (+ membros) | `Builder/ActivityController.php` | `ActivityPage.tsx` | `BuilderActivityTest.php`, `ActivityPage.test.tsx` |
| REQ-LOG-008 | GET admin activity + CSV | `Admin/ActivityController.php` | `admin/ActivityPage.tsx` | `AdminActivityTest.php`, `admin/ActivityPage.test.tsx` |
| REQ-LOG-009 | Permissão `audit.view` | `BuilderPermissions.php` | `builder-permissions.ts`, `TeamPage.tsx` | `UserActivityLoggerTest.php`, `BuilderActivityTest.php` |
| REQ-LOG-010 | Isolamento de leitura | controllers activity | — | `BuilderActivityTest.php`, `BrokerActivityTest.php` |
| REQ-LOG-011 | PII completo na frase e snapshots | `UserActivityCatalog.php` | — | `BrokerActivityRecordingTest.php`, `BuilderActivityRecordingTest.php` |
| REQ-LOG-012 | Retenção de 5 anos (purge) | `PurgeUserActivity.php`, `UserActivityEvent.php`, `routes/console.php` | — | `PurgeUserActivityTest.php`, `ScheduleRegistrationTest.php` |
| REQ-LOG-013 | Telas `/activity` + OpenAPI | controllers activity | `ActivityPage.tsx` (3 portais), `dashboard-nav.tsx` | `ActivityPage.test.tsx`, `docs/api/openapi.yaml` |

---

## dations

Ficha de imóvel recebido em dação, só no portal da construtora. Spec em `.specs/features/dations/spec.md`.

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-DAC-001 | Módulo só no portal da construtora | `routes/api.php`, `DationController.php` | — | `DationPublishTest.php` |
| REQ-DAC-002 | `dations.manage` cobre listar, ver, criar, editar, publicar, rascunho e excluir | `BuilderPermissions.php`, `DationPolicy.php` | `builder-permissions.ts` | `DationPermissionTest.php`, `DationTest.php` |
| REQ-DAC-003 | Dono do alpha recebe a permissão; comercial do seed não | `BuilderPermissions.php` | `builder-permissions.ts` | `DationPermissionTest.php` |
| REQ-DAC-004 | Sem chave para unidade, reserva ou venda | migration `create_dations_tables`, `Dation.php` | — | `DationLabelTest.php`, `DationSeederTest.php` |
| REQ-DAC-005 | Tipo `land`, `house` ou `apartment`, vazio no rascunho | `DationKind.php`, `Dation.php` | — | `DationLabelTest.php`, `DationServiceTest.php` |
| REQ-DAC-006 | O mesmo formulário no novo e na edição | — | — | tela nas tasks seguintes |
| REQ-DAC-007 | Rascunho incompleto grava | `DationService.php`, `DationRequest.php`, `DationSeeder.php` | — | `DationTest.php`, `DationSeederTest.php` |
| REQ-DAC-008 | Lista com rótulo, tipo, valor e status; `q` filtra o endereço; paginação de 15 | `Dation.php`, `DationController.php` | `DationsPage.tsx` | `DationLabelTest.php`, `DationTest.php`, `DationsPage.test.tsx` |
| REQ-DAC-009 | CEP reusa o endpoint da construtora | `CepController.php` | — | — |
| REQ-DAC-010 | Endereço completo: CEP, logradouro, número, bairro, cidade e UF | `Dation.php` | — | `DationLabelTest.php` |
| REQ-DAC-011 | Valor em reais, opcional, `>= 0`, sem INCC | `DationService.php` | — | `DationServiceTest.php`, `DationTest.php` |
| REQ-DAC-012 | Patrimônio opcional | `DationOccupancy.php`, `DationEncumbrance.php`, `DationService.php` | — | `DationServiceTest.php` |
| REQ-DAC-013 | CPF válido só em dígitos; a lista omite patrimônio | `DationController.php`, `DationService.php` | — | `DationServiceTest.php`, `DationTest.php` |
| REQ-DAC-014 | Números conforme o tipo | `DationService.php`, `DationTopography.php` | — | `DationServiceTest.php` |
| REQ-DAC-015 | Adicionais do catálogo atual, sem filtro por tipo | `DationService.php` | — | `DationServiceTest.php` |
| REQ-DAC-016 | Troca de tipo zera só os números do tipo antigo | `DationService.php` | — | `DationServiceTest.php` |
| REQ-DAC-017 | Descrição livre, sem geração por IA | `Dation.php`, `DationRequest.php` | — | — |
| REQ-DAC-018 | Galeria JPEG, PNG e WebP; capa é o menor `sort_order` | `DationMedia.php`, `DationMediaController.php` | — | `DationMediaTest.php` |
| REQ-DAC-019 | Publicar exige endereço completo e uma foto | `DationService.php`, `DationController.php` | — | `DationServiceTest.php`, `DationPublishTest.php` |
| REQ-DAC-020 | Sem rota pública, de corretor ou de admin | `routes/api.php` | — | `DationPublishTest.php` |
| REQ-DAC-021 | Sem foto ou sem endereço completo despublica | `DationService.php`, `DationMediaController.php` | — | `DationServiceTest.php`, `DationMediaTest.php` |
| REQ-DAC-022 | Voltar para rascunho é ação explícita | `DationController.php` | — | `DationPublishTest.php` |
| REQ-DAC-023 | Excluir a ficha apaga vínculos, arquivos e o diretório vazio; o formulário confirma e volta à lista | `DationService.php`, `DationMediaController.php`, `DationFormProvider.tsx` | `DationFormFooter.tsx`, `DationsPage.tsx` | `DationTest.php`, `DationMediaTest.php`, `DationFormPage.test.tsx` |
| REQ-DAC-024 | Outro tenant não lista, não lê e não altera | `DationPolicy.php`, `routes/api.php` | — | `DationTest.php`, `DationMediaTest.php` |
| REQ-DAC-025 | Corretor, visitante e admin não têm tela nem rota | `routes/api.php` | — | `DationPublishTest.php` |

OpenAPI do CRUD, de publicar/despublicar e da galeria: `docs/api/openapi.yaml`.

---

## building-commercial-types

| REQ | Descrição | BE | FE | Testes |
|-----|-----------|----|----|--------|
| REQ-TIPO-001 | Forma `vertical`, `subdivision`, `house`, `townhouse` ou `semi_detached` | `Enums/BuildingForm.php`, `BuildingController.php` | `lib/api.ts` | `BuildingFormTest.php` |
| REQ-TIPO-002 | `house_and_lot` vira `semi_detached`; a categoria do lote deixa de ser gravada | `BuildingCommercialFormMigration.php`, `UnitHouse.php` | — | `BuildingCommercialFormMigrationTest.php` |
| REQ-TIPO-003 | Casa grava uma unidade, com terreno e casa. A segunda unidade responde 422 | `HouseStructureService.php`, `HouseStructureController.php`, `BuildingController.php` | `HousePage.tsx`, `lib/api.ts`, `lib/house-sheet.ts` | `HouseStructureTest.php`, `HousePage.test.tsx` |
| REQ-TIPO-004 | O contrato e a tela de Casa não listam quadras nem pavimentos | `HouseStructureService.php`, `PurchaseProposalClauses.php` | `HousePage.tsx`, `BuildingsPage.tsx`, `BuildingFloorsDialog.tsx` | `HouseStructureTest.php`, `HousePage.test.tsx`, `LotCommercialReadTest.php`, `BuildingsPage.test.tsx` |
| REQ-TIPO-005 | Sobrados e Geminados gravam a mesma fileira, sem categoria, e recusam coluna dupla | `HouseAndLotStructureService.php`, `HouseAndLotStructureController.php` | `HouseAndLotPage.tsx`, `App.tsx`, `lib/api.ts` | `HouseAndLotStructureTest.php`, `HouseAndLotPage.test.tsx` |
| REQ-TIPO-006 | Salvar a fileira e publicar exige pelo menos duas unidades | `HouseAndLotStructureService.php`, `BuildingController.php` | `HouseAndLotPage.tsx` | `HouseAndLotStructureTest.php`, `HouseAndLotPage.test.tsx` |
| REQ-TIPO-007 | A forma muda só sem torre, sem quadra e sem unidade | `BuildingFormGuard.php` | — | `BuildingFormTest.php` |
| REQ-TIPO-008 | Menu, lista, site, corretor e contrato mostram Casa, Sobrados ou Geminados a partir da forma | `PurchaseProposalClauses.php`, `PublicBuildingList.php`, `Public/BuildingController.php` | `BuildingsPage.tsx`, `building-card.ts`, `BrokerUnitsDialog.tsx`, `BrokerBuildingInfoPanel.tsx`, `sites/src/lib/modelo.ts` | `LotCommercialReadTest.php`, `BuildingsPage.test.tsx`, `BrokerUnitsDialog.test.tsx`, `building-card.test.ts` |
| REQ-TIPO-009 | Loteamento segue aceitando coluna dupla; edifício segue exigindo torre | `SubdivisionStructureService.php`, `BuildingFormGuard.php`, `HouseAndLotStructureService.php` | — | `SubdivisionStructureTest.php`, `HouseAndLotStructureTest.php`, `BuildingFormTest.php` |
| REQ-TIPO-010 | Quadra dupla do valor antigo vira fileira, na ordem `sort_order`, `grid_column` | `BuildingCommercialFormMigration.php` | — | `BuildingCommercialFormMigrationTest.php` |
| REQ-TIPO-011 | Um sobrado isolado entra como Casa. A tela grava uma casa e não oferece outra | — | `HousePage.tsx` | `HousePage.test.tsx` |

OpenAPI da forma, da ficha da casa e de `GET/PUT /house`, `/townhouses` e `/houses`: `docs/api/openapi.yaml`. A lista pública também devolve `form`. A tela da Casa (OPO-32) grava em `/house`. A tela de Sobrados grava em `/townhouses` e a de Geminados em `/houses` (OPO-34), sem categoria e sem coluna dupla. O rascunho e o Editar de Sobrados abrem `/townhouses`. O menu, o card, o corretor, o site e a cláusula leem a forma (OPO-35). Glossário: `.specs/codebase/GLOSSARY.md`.

---

## Manutenção

Ao implementar feature nova:

1. Adicionar linhas neste arquivo (REQ → arquivos).
2. Referenciar REQ em `@see` no controller ou docblock do teste.
3. Atualizar `docs/api/openapi.yaml` se expôs endpoint novo.
