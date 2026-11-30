---
branch: feature/building-forms
status: draft
depends_on: buildings, reservations, building-floor-structure
source: docs/discovery/resumo-formas-empreendimento.md
---

# Feature: formas do empreendimento

## Objetivo

O empreendimento deixa de nascer sempre como edifício. Na criação, a construtora escolhe Edifício, Loteamento ou Casas com terreno. O edifício continua no wizard de torres. Loteamento e casas com terreno têm formulários próprios de quadras e lotes. O lote é o item vendido e segue o fluxo da unidade.

## Decisões fechadas

| Tema | Decisão |
|------|---------|
| Forma | Uma por empreendimento: `vertical`, `subdivision`, `house_and_lot`. Na fase 1, omitir a forma grava `vertical`, para o wizard atual seguir criando edifício. |
| Rótulos | Edifício, Loteamento, Casas com terreno. Finalidade (residencial, comercial, misto) continua outro campo. |
| Empreendimento já existente | `vertical`. |
| Troca de forma | Só enquanto não existe torre nem lote. |
| Quadra | Ocupa o lugar da torre nos dois tipos novos. Várias por empreendimento. |
| Modelo da quadra | `single` (uma coluna) ou `double` (até duas colunas). Não mistura. Não muda depois que a quadra tem lote. |
| Grade dupla | Da esquerda para a direita, desce a linha. A última linha pode ter um lote. Inserção de um em um. |
| Item vendido | O lote, com número próprio. As colunas não compartilham número. |
| Casa | Sempre presente em `house_and_lot`. Categorias casa, sobrado e geminada, com os mesmos campos. Pavimentos da casa não são editáveis. |
| Vaga da casa | Quantidade 1 ou 2, informativa. Sem vínculo e sem estoque. |
| Preço | Um preço no lote. `land_value` da proposta continua opcional. |
| Cópia | Características sim. Número, status e reserva não. |
| Trava | Reserva, venda ou reserva cancelada impede editar e remover o lote e remover a quadra. Lote livre na mesma quadra segue editável. Dá para incluir lote novo. |
| Fora | Mapa, memorial, matrícula, ruas, rede e a diferença jurídica entre loteamento e condomínio de lotes. Catálogo de modelos entre empreendimentos. |

## Requisitos

- `REQ-FORMA-001`: Criar empreendimento exige a forma. O valor persistido é `vertical`, `subdivision` ou `house_and_lot`.
- `REQ-FORMA-002`: Empreendimento existente fica `vertical`.
- `REQ-FORMA-003`: A forma muda só sem torre e sem lote. Com estrutura, a API responde 422 e mantém a forma.
- `REQ-FORMA-004`: `vertical` continua no wizard de torres. Quadra e lote são recusados nesse formulário.
- `REQ-FORMA-005`: `subdivision` e `house_and_lot` recusam torre e pavimento.
- `REQ-FORMA-006`: Loteamento e casas com terreno expõem contratos de cadastro separados.
- `REQ-FORMA-007`: Nome, finalidade, endereço, modo de preço, publicação e acesso do corretor permanecem no empreendimento.
- `REQ-FORMA-008`: Uma quadra nasce `single` ou `double`. O empreendimento pode ter as duas.
- `REQ-FORMA-009`: Quadra `single` só aceita coluna 1. Quadra `double` aceita colunas 1 e 2, preenchidas da esquerda para a direita.
- `REQ-FORMA-010`: O modelo da quadra não muda se ela já tem lote.
- `REQ-FORMA-011`: Dá para definir a quantidade de lotes e também inserir, remover e copiar um lote.
- `REQ-FORMA-012`: O número do lote é único na quadra.
- `REQ-FORMA-013`: A ficha de terreno tem número, área, frente, profundidade, esquina, preço e status. Esquina é sim ou não.
- `REQ-FORMA-014`: Em casas com terreno, cada lote tem categoria casa, sobrado ou geminada e os campos área construída, quartos, suítes, banheiros, lavabos, sacadas, vagas, posição solar e acabamentos.
- `REQ-FORMA-015`: Loteamento recusa ficha de casa. Casas com terreno recusam lote sem casa.
- `REQ-FORMA-016`: Vaga da casa é 1 ou 2 e não cria unidade de garagem.
- `REQ-FORMA-017`: Copiar lote grava a ficha no destino, com número novo, status disponível e sem reserva.
- `REQ-FORMA-018`: Lote com reserva, venda ou reserva cancelada não edita e não sai. A quadra que o contém não sai. Outro lote da quadra pode ser editado e um lote novo pode entrar.
- `REQ-FORMA-019`: Reserva, proposta, contrato, preço INCC ou fixo, publicação e acesso do corretor tratam o lote como a unidade.
- `REQ-FORMA-020`: O preço vendido é o do lote. O valor do terreno da proposta não o substitui.

## Fora de escopo

- Mapa, memorial descritivo, matrícula, infraestrutura e enquadramento jurídico do loteamento.
- Preset reutilizável entre empreendimentos.
- Pavimentos da casa e estoque de vagas.
- Teto de quadras ou de lotes.
- Mudar a estrutura de torres do edifício.
