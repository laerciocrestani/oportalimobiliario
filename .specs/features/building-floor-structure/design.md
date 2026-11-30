# Design: building-floor-structure

**Spec**: `.specs/features/building-floor-structure/spec.md`
**Status**: Approved

## Architecture Overview

A torre continua em `floors` + `units`. O que muda é a regra do número, o papel da unidade dentro do pavimento e o estoque de onde a reserva pode tirar vaga.

O hall fica preso no `0`. Subsolo (`< 0`) é só garagem. O `1` deixa de ser um andar. Andares `>= 2` escolhem finalidade dentro da categoria do empreendimento.

Vaga deixa de ser “andar com `kind = garage`”. Passa a ser `units.role = garage`. Isso permite loja (`101`) e vaga (`V01`) no mesmo hall. Pavimento residencial ou comercial não guarda vaga: aponta para os pavimentos que formam o estoque.

A reserva reusa `ReservationGarageService` e o pivô `reservation_garage_units`. A pré-atribuição é outra tabela. Na hora da reserva, as vagas presas entram sozinhas e o corretor só acrescenta vagas livres do estoque permitido.

```mermaid
graph TD
    subgraph torre [Torre]
        Hall["Floor 0 hall"]
        Sub["Floor -1 garage"]
        Hab["Floor 2 residential ou commercial"]
    end
    Hab -->|floor_garage_stocks| Sub
    Hab -->|floor_garage_stocks| Hall
    Loja["Unit role habitable 101"] --> Hall
    VagaHall["Unit role garage V01"] --> Hall
    VagaSub["Unit role garage S1-01"] --> Sub
    Apto["Unit 201"] --> Hab
    Apto -->|unit_garage_assignments| VagaSub
    Reserva["Reservation"] -->|unit_id| Apto
    Reserva -->|reservation_garage_units| VagaSub
```

## Code Reuse Analysis

| Peça | Onde | Uso |
|------|------|-----|
| `Floor`, `FloorKind`, `BuildingStructureService` | `backend/app/Models/Floor.php`, `Services/BuildingStructureService.php` | Validar número, hall fixo e finalidade. O sync de andares permanece. |
| `BuildingUnitGridService` | `backend/app/Services/BuildingUnitGridService.php` | Grava unidades. Passa a receber `role`, `no_garage`, restrição e códigos de vaga presa. |
| `unitCode` | `frontend/src/apps/builder/lib/floor-stack.ts` | Troca a fórmula. O backend confere o mesmo padrão. |
| `ReservationGarageService` | `backend/app/Services/ReservationGarageService.php` | Lock, pivô e cascata de status. Sai a recusa de vaga como item principal. Entra o filtro de estoque. |
| `reservation_garage_units` | migration existente | Vaga em reserva ou venda. Não recriar. |
| `BrokerUnitsDialog` | `frontend/src/apps/broker/components/BrokerUnitsDialog.tsx` | Picker passa a filtrar estoque. Vaga sem vínculo ganha pré-reserva. |
| `BuildingCategory` | `backend/app/Enums/BuildingCategory.php` | Já existe. A troca ganha guarda no `BuildingController`. |

`normalizeFloorsBelowHall` deixa de forçar garagem em tudo que está abaixo do hall. Com o hall no `0`, “abaixo” já é número negativo.

`Unit::isGarage()` hoje lê `floor.kind`. Passa a ler `role`, senão o hall misto não funciona.

Não há concern ativo em `.specs/codebase/CONCERNS.md` sobre este fluxo. O ponto frágil é o mapa em `floor-stack.ts`: `buildSkeleton`, `addFloor` e `nextFloorNumber` ainda nascem o hall no `1` e pulam o `0`.

## Components

### FloorStructureRules

- **Purpose**: Regras puras de número, finalidade e código, iguais no backend e no mapa.
- **Location**: `backend/app/Support/FloorStructureRules.php` e `frontend/src/apps/builder/lib/floor-stack.ts`
- **Interfaces**:
  - `assertFloorNumber(int $number): void` — recusa `1`
  - `ordinal(int $number): int` — `0 → 1`, `2 → 2`, `3 → 3`
  - `unitCode(int $number, string $role, int $position): string`
  - `allowedKinds(BuildingCategory $category, int $number): list<FloorKind>`
- **Dependencies**: `BuildingCategory`, `FloorKind`, `UnitRole`
- **Reuses**: `unitCode` e `floorPurposeOptions` do mapa

Códigos:

| Onde | Papel | Código |
|------|--------|--------|
| Térreo `0` | habitável | `101`, `102` |
| Térreo `0` | vaga | `V01`, `V02` |
| Subsolo `-1`, `-2` | vaga | `S1-01`, `S2-01` |
| Andar `2`, `3` habitável | habitável | `201`, `301` |
| Andar `2`, `3` só garagem | vaga | `201`, `301` |

A posição conta só entre unidades do mesmo papel no pavimento. No hall, a loja 1 e a vaga 1 não competem pelo código.

### BuildingStructureService

- **Purpose**: Garantir hall único no `0` e finalidade compatível com a categoria.
- **Location**: `backend/app/Services/BuildingStructureService.php`
- **Interfaces**:
  - `replace(Building, towers)` — já existe; passa a validar antes de gravar
  - Pavimento consumidor aceita `garage_floor_numbers: int[]`
- **Dependencies**: `FloorStructureRules`, `FloorGarageStockService`
- **Reuses**: `syncFloors`, `assertLockedFloorsKept`

Regras no payload:

- Exatamente um pavimento `number = 0`, `kind = hall`. Ausência ou outro `kind` → 422.
- `number < 0` só `garage`. `number = 1` → 422. `number >= 2` só finalidade que `allowedKinds` devolve.
- `remove` do `0` → 422.
- `floors_count` da torre conta andares com número `>= 2`.
- `resolveFloors`, quando o cliente manda só `floors_count`, gera hall no `0` e andares `2..n+1`. Não gera o `1`.

### FloorGarageStockService

- **Purpose**: Ligar o pavimento habitável aos pavimentos de onde a vaga pode sair.
- **Location**: `backend/app/Services/FloorGarageStockService.php`
- **Interfaces**:
  - `sync(Floor $consumer, list<int> $sourceNumbers): void`
- **Dependencies**: `Floor`, mesma torre
- **Reuses**: transação já aberta por `BuildingStructureService` e `BuildingUnitGridService`

Consumidor: `residential`, `commercial` ou `hall`. Origem: `garage` ou `hall` da mesma torre. O hall pode apontar para si (loja usa `V01`). Vários andares podem apontar para a mesma origem.

Lista vazia significa pavimento sem garagem. Tirar uma origem que ainda tem vaga presa ou restrição de unidade nesse consumidor → 422.

### UnitGarageAssignmentService

- **Purpose**: Marca "sem vaga", restrição de pavimento e vagas presas.
- **Location**: `backend/app/Services/UnitGarageAssignmentService.php`
- **Interfaces**:
  - `sync(Unit $unit, bool $noGarage, ?string $garageFloorId, list<string> $garageUnitIds): void`
  - `unlink(Unit $garage): void` — só se a vaga está `available` e não está em `reservation_garage_units`
- **Dependencies**: estoque do pavimento da unidade, `UnitStatus`
- **Reuses**: lock por id, no mesmo espírito de `ReservationGarageService`

Unidade nova: `no_garage = false`, sem restrição, sem vaga presa.

`no_garage = true` zera restrição e vínculos. Vaga presa precisa estar `available`, ser `role = garage`, pertencer a uma origem do estoque e, se houver restrição, a esse pavimento. `garage_unit_id` é único.

### ReservationGarageService

- **Purpose**: Aplicar estoque, "sem vaga" e venda avulsa em cima do lock que já existe.
- **Location**: `backend/app/Services/ReservationGarageService.php`
- **Interfaces**:
  - `lockPrimaryAndGarages(Unit $primary, list<string> $garageUnitIds)` — assinatura atual
  - `allowedGarageIds(Unit $primary): list<string>` — estoque livre visível ao corretor
- **Dependencies**: `unit_garage_assignments`, `floor_garage_stocks`
- **Reuses**: `attachLocked`, `syncStatus`, `detachAndRelease`

Item principal habitável:

- `no_garage` → recusa qualquer `garage_unit_ids`.
- Sem estoque no pavimento → só segue se não vier vaga.
- O serviço une as vagas presas com as enviadas pelo corretor. As presas não precisam ser reenviadas.
- Extra só entra se estiver livre: `available`, sem linha em `unit_garage_assignments`, origem do estoque, ou só o pavimento restrito.

Item principal vaga:

- Permitido só sem linha em `unit_garage_assignments`.
- `garage_unit_ids` tem de vir vazio.
- O restante do fluxo (pré-reserva, proposta, sinal, contrato, `sold`) usa a unidade principal como hoje. Proposta e contrato não ganham campo novo.

Cancelar, expirar ou liberar devolve a vaga para `available` e remove o pivô da reserva. A linha de `unit_garage_assignments` fica. A vaga volta a “presa”, não a “livre”.

Estado derivado, nesta ordem: status `pre_reserved`, `reserved` ou `sold`, ou pivô de reserva → em reserva/venda; senão linha de assignment → presa; senão → livre.

### Mapa e picker

- **Purpose**: O gestor monta a torre e configura estoque e vaga; o corretor só escolhe dentro do estoque.
- **Location**: `frontend/src/apps/builder/lib/floor-stack.ts`, `StructureFloorMap.tsx`, `frontend/src/apps/broker/components/BrokerUnitsDialog.tsx`
- **Interfaces**:
  - `floorPurposeOptions(number, floors, category)`
  - `buildSkeleton` nasce hall no `0` e o próximo andar no `2`
  - `nextFloorNumber` pula o `1` (`0 + 1 = 2`, `2 - 1 = 0`)
  - `removeFloor` não remove o `0`
- **Dependencies**: categoria já escolhida em `BuildingWizardIdentityStep`
- **Reuses**: pilha, clone e exceção atuais

No hall comercial ou misto o mapa deixa adicionar loja e vaga. No residencial, o hall aceita só vaga, ou fica vazio. Pavimento habitável ganha a escolha dos pavimentos de estoque. A unidade ganha "sem vaga", vagas presas e, opcionalmente, um pavimento do estoque.

No corretor, `isGarageUnit` lê `is_garage` da API, não `floor_kind === 'garage'`. Vaga livre mostra pré-reserva. Vaga presa mostra a unidade dona e não oferece reserva. Unidade "sem vaga" não abre picker.

## Data Models

### UnitRole

```php
enum UnitRole: string
{
    case Habitable = 'habitable';
    case Garage = 'garage';
}
```

Coluna `units.role`, default `habitable`. Backfill: unidade em pavimento `garage` vira `garage`; o resto fica `habitable`.

`units.no_garage` boolean default `false`. `units.garage_floor_id` uuid nullable, nullOnDelete. Apagar o pavimento de origem limpa a restrição; o serviço impede essa remoção enquanto houver vaga presa apontando para ele.

### floor_garage_stocks

```text
id uuid
tenant_id
floor_id          FK floors cascade   -- consumidor
garage_floor_id   FK floors cascade   -- origem
unique (floor_id, garage_floor_id)
```

### unit_garage_assignments

```text
id uuid
tenant_id
unit_id           FK units cascade    -- habitável
garage_unit_id    FK units cascade unique
```

Uma vaga presa pertence a uma unidade. A reserva continua em `reservation_garage_units`.

### Payload

Estrutura, no pavimento consumidor:

```json
{ "number": 2, "kind": "residential", "garage_floor_numbers": [-1, 0] }
```

Grade, na unidade:

```json
{
  "code": "201",
  "role": "habitable",
  "no_garage": false,
  "garage_floor_number": null,
  "assigned_garage_codes": ["S1-01"]
}
```

`assigned_garage_codes` resolve depois do upsert, porque a vaga pode nascer no mesmo request. Código é único por torre (`units` unique `tower_id + code`).

Depois de publicado, o mesmo sync entra por `PUT /api/builder/units/{unit}/garage` com `no_garage`, `garage_floor_id` e `garage_unit_ids`. A grade de rascunho e esse endpoint chamam o mesmo service.

Resposta de unidade (builder e corretor) inclui `role`, `is_garage`, `no_garage`, `garage_floor_id` e `assigned_garage_units`. O serializer do corretor continua expondo `floor_kind`.

## Error Handling Strategy

| Situação | Resposta | Quem vê |
|----------|----------|---------|
| Andar `1`, dois halls, hall fora do `0`, subsolo que não é garagem | 422 no structure/grid | Gestor, no mapa |
| Finalidade fora da categoria | 422 | Gestor |
| Categoria incompatível com pavimento ou loja já existente no hall | 422 no PATCH do empreendimento; categoria não muda | Gestor, no tipo do empreendimento |
| Estoque aponta para outra torre, ou para pavimento que não é garagem nem hall | 422 | Gestor |
| "Sem vaga" com `garage_unit_ids` na reserva | 422 | Corretor |
| Vaga fora do estoque, já presa, ou já reservada | 422 | Corretor |
| Vaga presa como item principal | 422 | Corretor |
| Desvincular vaga que não está `available` | 422 | Gestor |

Mensagens em português, no mesmo estilo de `ReservationGarageService`.

## Tech Decisions

| Decisão | Escolha | Por quê |
|---------|---------|---------|
| Vaga no hall | `units.role`, não um segundo `Floor` | Um número `0` por torre. Loja e vaga dividem o pavimento. |
| Estoque | `floor_garage_stocks` por número no payload | O mapa ainda não tem id na primeira gravação. Vários andares podem apontar para a mesma origem. |
| Pré-atribuição separada do pivô da reserva | `unit_garage_assignments` permanece no cancelamento | "Presa" e "em reserva" são estados diferentes. Cancelar devolve a vaga para a unidade, não para o estoque livre. |
| Vagas presas na reserva | O servidor une as presas com as extras | O corretor não reescolhe o que o gestor já prendeu. Não há teto. |
| Venda avulsa | A vaga sem vínculo vira `reservations.unit_id` | Mesmo fluxo. `garage_unit_ids` fica vazio. Inverte a regra atual de `REQ-RGS-002`. |
| Código | Frontend gera, backend recusa divergência | A grade já manda `code`. A conferência impede `L01` e código com o número cru `0`. |
| Dados | Seeders reescritos, sem migration de renumeração | Não há produção. Banco de dev com hall no `1` só fica consistente depois do seed de novo. Sem `migrate:fresh` implícito. |
| Proposta e contrato | Sem campo novo | Fora da spec. Unidade principal vaga percorre o fluxo com os atributos que já tem. |

## Fora do design

- Teto de vagas, PATCH de vaga depois da reserva, portal público e cláusula nova de proposta.
- Migration que reescreve andar `1` → `0` em base já vendida.
