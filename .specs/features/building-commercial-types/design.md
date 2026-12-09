# Design: tipos comerciais do empreendimento

**Spec**: `.specs/features/building-commercial-types/spec.md`
**Status**: Draft

## Architecture Overview

O que se vende continua sendo `units`. Casa, Sobrados e Geminados são valores de `buildings.form`. Sobrados e Geminados compartilham o serviço de quadras que hoje atende `house_and_lot`. Casa tem endpoint próprio e grava uma unidade só.

Toda unidade do banco tem exatamente um pai: torre ou quadra (`units_structure_parent_check`). A Casa também grava uma quadra, com um lote. Essa quadra não entra na tela nem no contrato da Casa. Ela existe para a unidade ter pai e para reserva, proposta e contrato seguirem em `unit_id`.

```mermaid
graph TD
    menu["Menu do empreendimento"]
    menu --> vertical["vertical: torres e pavimentos"]
    menu --> subdivision["subdivision: quadras e lotes"]
    menu --> house["house: uma ficha"]
    menu --> townhouse["townhouse: quadras"]
    menu --> semi["semi_detached: quadras"]
    vertical --> unit["units"]
    subdivision --> plot["unit_plots"]
    house --> one["1 block + 1 unit + plot + house"]
    townhouse --> row["blocks layout single"]
    semi --> row
    row --> lot["units + unit_plots + unit_houses"]
    one --> reserva["reservations.unit_id"]
    lot --> reserva
    unit --> reserva
```

Contexto: a construtora grava no portal builder. O corretor reserva a unidade. O site lê o empreendimento publicado. Nenhuma integração nova.

## Trade-offs

| Alternativa | Efeito | Decisão |
|-------------|--------|---------|
| Unidade da Casa sem torre e sem quadra | Quebra o check que obriga um pai. Reabre unidade de edifício solta. | Recusada. |
| Quadra interna de um lote, invisível na Casa | O check permanece. A tela não lista quadras. O endpoint recusa a segunda unidade. | Adotada. |
| Dois serviços, um para Sobrados e outro para Geminados | A ficha é a mesma. A diferença é o valor de `form`. Dois serviços divergem sem regra que os separe. | Recusada. |
| Manter `house_and_lot` como Geminados | O nome passa a mentir: Casa é que é a casa com terreno. | Recusada. Migra para `semi_detached`. |
| Guardar parede compartilhada como vínculo entre unidades | A descoberta fechou que a ordem na fileira basta. | Recusada. |
| Exigir duas unidades só na publicação | O rascunho salvaria um Sobrados de uma unidade e a regra nasceria tarde. | Recusada. O save da estrutura já exige duas. |

## Code Reuse

| Peça | Onde | Uso |
|------|------|-----|
| Identidade do empreendimento | `BuildingController`, formulário de identidade | Nome, finalidade, endereço, preço, publicação |
| Quadras e fichas | `HouseAndLotStructureService` | Sobrados e Geminados. Sai a categoria. `layout` só `single`. |
| Trava e cópia | A mesma regra do lote | Unidade com reserva, venda ou reserva cancelada |
| Item vendido | `units`, reserva, proposta, contrato | Sem segundo alvo |
| Guarda da forma | `BuildingFormGuard` | Inclui unidade, além de torre e quadra |
| Texto da proposta | `PurchaseProposalClauses::houseKind` | Lê `buildings.form` |
| Tela de quadras | `HouseAndLotPage` | Sobrados e Geminados, sem o seletor de categoria |
| Rótulos | `building-card.ts`, card da lista, site, corretor | Casa, Sobrados, Geminados |

Loteamento continua em `SubdivisionStructureService`. Edifício continua no wizard de torres. Os dois recusam os endpoints novos, e os novos recusam torre.

## Data Model

`buildings.form`: `vertical` | `subdivision` | `house` | `townhouse` | `semi_detached`.

Migração:

- `house_and_lot` vira `semi_detached`.
- `unit_houses.category` sai. O enum `HouseCategory` sai junto com a leitura.
- Quadra `double` de empreendimento que era `house_and_lot` vira `single`. Os lotes permanecem na ordem `sort_order`, `grid_column`. `grid_column` fica 1. Quadra de loteamento não entra nessa migração.

Integridade, no serviço:

- `house`: uma quadra, uma unidade, um `unit_plots`, um `unit_houses`. Sem torre. Sem categoria.
- `townhouse` e `semi_detached`: uma ou mais quadras, `layout` `single`, duas ou mais unidades, cada uma com terreno e casa. Sem torre. Sem categoria.
- `subdivision`: sem casa, como hoje. `double` continua aceito.
- `vertical`: sem quadra, como hoje.

A troca de forma passa a olhar torre, quadra e unidade. A mensagem continua 422.

Publicar Casa exige a unidade única já gravada. Publicar Sobrados ou Geminados exige as duas unidades. Os campos da ficha seguem a obrigatoriedade de hoje. Preço continua podendo faltar.

## Interfaces

Cabeçalho do empreendimento permanece em `BuildingController`.

Estrutura:

- `GET/PUT /api/builder/buildings/{building}/house`: só `house`. Corpo é a ficha do terreno e a ficha da casa da unidade única. Resposta sem lista de quadras. Segunda unidade, torre ou quadra extra respondem 422.
- `GET/PUT /api/builder/buildings/{building}/townhouses`: só `townhouse`. O corpo é o das quadras atuais, sem `house.category`, com `layout` `single`.
- `GET/PUT /api/builder/buildings/{building}/houses`: só `semi_detached`. O mesmo corpo de `/townhouses`.

Os dois últimos chamam o mesmo serviço. A rota confere a forma do empreendimento antes de gravar.

Corretor, site e contrato leem `buildings.form`. A unidade deixa de expor categoria de casa. O card da Casa mostra a unidade, sem contagem de quadras. Sobrados e Geminados continuam mostrando quadras.

Menu do builder:

| Rótulo | Forma | Rota da tela |
|--------|-------|----------------|
| Edifício | `vertical` | `/buildings/new` |
| Loteamento | `subdivision` | `/buildings/new/subdivision` |
| Casa | `house` | `/buildings/new/house` |
| Sobrados | `townhouse` | `/buildings/new/townhouses` |
| Geminados | `semi_detached` | `/buildings/new/houses` |

A tela de Casa reúne identidade, terreno e casa. A tela de Sobrados reusa a de Geminados.

`docs/api/openapi.yaml` e `.specs/codebase/GLOSSARY.md` acompanham os cinco valores.

## Plano de implementação

Issues em [OPO-29](https://linear.app/oportalimobiliario/issue/OPO-29/tipos-comerciais-casa-sobrados-e-geminados). Uma issue, um commit.

1. **[OPO-30](https://linear.app/oportalimobiliario/issue/OPO-30) Dados.** Enum, migração de `house_and_lot`, fileira única nesses empreendimentos, queda da categoria, guarda da forma com unidade. Pest da migração e da troca de forma.
2. **[OPO-31](https://linear.app/oportalimobiliario/issue/OPO-31) Casa na API.** Endpoint `/house`, uma unidade, 422 na segunda. Depende de OPO-30.
3. **[OPO-32](https://linear.app/oportalimobiliario/issue/OPO-32) Casa na tela.** Sem quadras. Vitest do save da ficha. Depende de OPO-31.
4. **[OPO-33](https://linear.app/oportalimobiliario/issue/OPO-33) Fileira na API.** `/townhouses` e `/houses` no mesmo serviço, sem categoria, só `single`, mínimo de duas unidades no save e na publicação. Depende de OPO-30.
5. **[OPO-34](https://linear.app/oportalimobiliario/issue/OPO-34) Fileira na tela.** Sobrados e Geminados sem categoria. Depende de OPO-33.
6. **[OPO-35](https://linear.app/oportalimobiliario/issue/OPO-35) Leitura.** Menu, card, corretor, site e cláusula do contrato leem a forma. Depende de OPO-32 e OPO-34.

Cada fase fecha com Pest no endpoint alterado e, na tela, Vitest do fluxo.

## Riscos

- A quadra interna da Casa aparece se algum serializador de empreendimento devolver `blocks` sem filtrar a forma. O contrato de `/house` e o card cobrem isso com teste.
- Geminado antigo com um lote só passa a falhar no save até ganhar o segundo. A leitura desse rascunho continua.
- Reescrever a quadra dupla muda `grid_column`. A ordem de leitura dos lotes permanece. Loteamento fica fora.
- O texto do contrato de um sobrado isolado diz Casa, porque a forma é `house`. É a classificação fechada na descoberta.
