# ROADMAP — Oportalimobiliário

## Milestones

| Fase | Feature | Escopo tlc | Entrega |
|------|---------|------------|---------|
| 0 | `infra-docker` | Medium | docker-compose + bootstrap apps |
| 0 | `frontend-shell` | Large | shadcn preset + layout + dashboards base |
| 1 | `tenancy` | Large/Complex | TenantContext + middlewares + trait |
| 1 | `auth` | Large | Sanctum + login frontend/backend |
| 2 | `buildings` | Large | CRUD buildings + units |
| 2 | `reservations` | Medium | Reservation soft com expiração |
| 2 | `reservation-timeline` | Complex | Timeline pré-reserva → proposta → sinal → contrato → venda |
| 3 | `broker-invites` | Large/Complex | Convites + unit_access cross-tenant |
| 4 | `admin-tenants` | Medium | Gestão de construtoras |
| 5 | `public-portal` | Large | Listagem read-only + SEO |
| 6 | `subdomain-portals` | Large | Acesso por subdomínio (construtora/corretor/admin/www + api) |

## Ordem de dependências

1. `infra-docker` → bootstrap
2. `tenancy` + `frontend-shell` (paralelo após infra)
3. `auth` (após tenancy)
4. `buildings` → `reservations` → `reservation-timeline`
5. `broker-invites` (após buildings + auth)
6. `admin-tenants` (após tenancy)
7. `public-portal` (após buildings publicados)
8. `subdomain-portals` (após frontend-shell + auth + public-portal)

## Status atual

| Feature | Spec | Design | Tasks | Execute |
|---------|------|--------|-------|---------|
| infra-docker | done | — | done | done |
| frontend-shell | done | done | done | done |
| tenancy | done | done | done | done |
| auth | done | done | done | done |
| buildings | done | inline | inline | done |
| reservations | done | inline | inline | done |
| reservation-timeline | done | done | — | done |
| broker-invites | done | inline | inline | done |
| admin-tenants | done | inline | inline | done |
| public-portal | done | inline | inline | done |
| subdomain-portals | done | done | done | done |
| building-wizard | done | done | done | done |
| builder-contracts | done | done | done | done |
| builder-team | done | inline | inline | done |
| user-activity-log | done | done | done | done |
| reservation-progress-flex | done | done | done | Entregas 1–4 |
| building-wizard-redesign | done | done | done | done |
| reservation-garage-spots | done | done | done | done |
| reservation-kanban-queue | done | done | done | done |
| reservation-kanban-post-proposal | done | done | done | done |
| reservation-witness-permission | done | — | done | done |
| building-floor-structure | done | done | done | done |

## Próximos passos (pós-MVP v1)

- ~~**`building-wizard`**~~ **done** (wizard 4 steps, INCC-M na leitura, admin INCC/amenities, seed `Residencial Bosque`)
- ~~**`building-wizard-redesign`**~~ **done** (3 steps, pilha de andares, subsolo/garagem, térreo 0, clone com exceção)
- ~~**`reservation-garage-spots`**~~ **done** (vínculo 0..N vagas na reserva; seeds; picker corretor)
- **`reservation-kanban-queue`:** fila vs mensagem no Kanban até proposta **done**
- **`reservation-kanban-post-proposal`:** dono da bola Formalização → Vendida (matriz H–S) **done**
- **`reservation-witness-permission`:** elegibilidade `reservations.witness` + slot por reserva **done**
- **`builder-contracts`:** catálogo + emissão PDF **done**; GOV / upload assinado / `sold` na timeline **done**
- ~~**`reservation-timeline` Fase A:**~~ migrations + GET timeline + componente UI
- ~~**`reservation-timeline` Fase B:**~~ proposta (form corretor + decisão gestor); `PATCH confirm` alias de `POST /proposal`; TTL 48h após aceite; recusa soft
- ~~**`reservation-timeline` Fase C:**~~ sinal (comprovante + aprovação + alerta 48h)
- ~~**`reservation-timeline` Fase D:**~~ GOV, upload do contrato assinado, `sold`
- ~~**`user-activity-log`:**~~ **done** (log pessoal append-only, `/activity` nos 3 portais, CSV admin, purge 5 anos)
- ~~Policies Spatie granulares por permission~~ → feature `builder-team` **done**
- ~~`schedule:work` ou cron em produção para expiração de reservations~~ **done** (serviço Docker `scheduler`; produção: mesmo processo ou cron `schedule:run`)
- Deploy `diadimoveis.com.br` (REQ-SUB-012) — **adiado**
- **`building-floor-structure`:** T1–T13 commitadas. Hall no 0, `units.role`, estoque e venda avulsa.
