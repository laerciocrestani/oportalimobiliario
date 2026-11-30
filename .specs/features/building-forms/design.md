# Design: building-forms

**Spec**: `.specs/features/building-forms/spec.md`
**Status**: Draft

## Architecture Overview

O item vendido continua sendo `units`. Reserva, proposta, contrato, status e preço já apontam para `unit_id`. Um lote novo, com outra chave, obrigaria a bifurcar esse fluxo. A forma do empreendimento muda o pai estrutural e a ficha, não o ciclo comercial.

`buildings.form` separa três processos. O edifício segue em `towers` e `floors`. Loteamento e casas com terreno usam `blocks` (quadras). A ficha de terreno fica em `unit_plots`. A ficha da casa fica em `unit_houses`, só em casas com terreno. Os dois cadastros novos têm validação, endpoint e tela próprios. O que pode ser comum é a regra de lote travado, a cópia da ficha e a posição na grade.

```mermaid
graph TD
    Building["buildings.form"]
    Building -->|vertical| Tower["towers e floors"]
    Building -->|subdivision| BlockL["blocks"]
    Building -->|house_and_lot| BlockH["blocks"]
    Tower --> UnitV["units"]
    BlockL --> UnitL["units"]
    BlockH --> UnitH["units"]
    UnitL --> PlotL["unit_plots"]
    UnitH --> PlotH["unit_plots"]
    UnitH --> House["unit_houses"]
    Reserva["reservations.unit_id"] --> UnitV
    Reserva --> UnitL
    Reserva --> UnitH
```

## Trade-offs

| Alternativa | Efeito | Decisão |
|-------------|--------|---------|
| Tabela `lots` paralela a `units` | Formulários nascem isolados. Reserva, proposta, contrato, INCC e portal passam a ter dois alvos. | Recusada. O fluxo comercial é o da unidade. |
| Colunas de terreno e casa em `units` | Um formulário único cresce no meio da unidade do edifício. | Recusada. Os processos novos precisam divergir. |
| `units` como item vendido, fichas em tabelas 1:1, APIs separadas | O ciclo comercial permanece. Loteamento não enxerga casa. Casas não enxergam torre. | Adotada. |

## Code Reuse

| Peça | Onde | Uso |
|------|------|-----|
| Empreendimento | `Building`, wizard de identidade | Nome, finalidade, endereço, modo de preço, publicação, acesso do corretor |
| Item vendido | `Unit`, `UnitStatus`, preço INCC | Status, preço, código |
| Reserva em diante | `reservations.unit_id` e serviços já ligados à unidade | Sem segundo alvo |
| Cópia | Características sem identidade, código nem status | Mesma regra da unidade do edifício |
| Trava | Unidade com reserva, venda ou reserva cancelada | Vale para o lote e impede remover a quadra |
| Torre e pavimento | Wizard e `BuildingStructureService` | Só `vertical`. Os outros formulários não chamam esses endpoints |

`scopeForSale` já trata unidade sem pavimento como vendável. Lote não cria `floor_id`. Garagem de edifício não é chamada para esses formulários.

## Data Model

`buildings.form`: `vertical` | `subdivision` | `house_and_lot`. Default `vertical`. Linhas atuais recebem `vertical`.

`blocks`: `building_id`, `name`, `layout` (`single` | `double`), `sort_order`.

`units.tower_id` volta a aceitar nulo. Entra `block_id` nulo e a coluna da grade (`1` ou `2`) com a ordem.

Integridade, em serviço e em check no banco:

- `vertical`: `tower_id` preenchido, `block_id` nulo, sem `unit_plots` nem `unit_houses`.
- `subdivision` e `house_and_lot`: `block_id` preenchido, `tower_id` nulo, um `unit_plots`.
- `house_and_lot`: também um `unit_houses`.
- `subdivision`: sem `unit_houses`.

Número único por quadra: índice único (`block_id`, `code`). O edifício mantém o único (`tower_id`, `code`).

`unit_plots`: `area_m2`, `frontage_m`, `depth_m`, `corner` (boolean). O número do lote é `units.code`. Preço e status ficam na unidade.

`unit_houses`: `category` (`house` | `two_story` | `semi_detached`), `built_area_m2`, `bedrooms`, `suites`, `bathrooms`, `powder_rooms`, `balconies`, `parking_spaces` (`1` ou `2`), mais posição solar e acabamentos já existentes na unidade do edifício.

Grade:

- `single`: toda unidade na coluna `1`, em ordem.
- `double`: a ordem preenche coluna 1, coluna 2 e desce. A última linha pode ter só a coluna 1.
- Inserir um lote ocupa a próxima célula. Remover lote livre recompacta a grade. Lote travado não muda de célula.

O layout da quadra não muda se já existe lote.

## Interfaces

Cabeçalho do empreendimento permanece em `BuildingController`. O corpo novo exige `form`.

Estrutura, separada:

- Loteamento: recurso de quadras e lotes que grava `units` + `unit_plots` e recusa casa.
- Casas com terreno: outro recurso, que grava `units` + `unit_plots` + `unit_houses` e recusa lote sem casa.
- Edifício: estrutura atual, que recusa quadra.

Corretor, portal e contrato leem a unidade. O serializador acrescenta a ficha de terreno, e a da casa quando a forma é `house_and_lot`. Não há escolha de vaga nesse fluxo.

## Plano de implementação

1. **Dados e guarda.** `form`, `blocks`, fichas, `tower_id` nulo com check, backfill `vertical`. Teste de que o edifício atual continua exigindo torre e de que a forma não muda com estrutura.
2. **Loteamento.** API e tela próprias: quadras simples e duplas, quantidade, lote a lote, cópia e trava.
3. **Casas com terreno.** Outra API e outra tela, com a ficha da casa. Sem reutilizar o payload do loteamento.
4. **Leitura comercial.** Corretor, site público e contrato mostram o lote com a ficha da forma. Reserva segue em `unit_id`.

Cada fase fecha com Pest no endpoint e, nas telas, Vitest do fluxo de cadastro.

## Riscos

- Tornar `tower_id` nulo abre um buraco se algum caminho de edifício gravar unidade sem torre. O check e o teste do wizard cobrem isso.
- Dois endpoints parecidos no início podem ser fundidos por pressa. A spec recusa um payload só com seção de casa opcional.
- Reserva cancelada continua travando a ficha para sempre, igual à unidade do edifício.
