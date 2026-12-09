---
branch: feature/building-commercial-types
status: draft
depends_on: building-forms
source: docs/discovery/resumo-casa-sobrados-geminados.md
---

# Feature: tipos comerciais do empreendimento

## Objetivo

O empreendimento passa a nascer como Casa, Sobrados ou Geminados, além de Edifício e Loteamento. O tipo é do empreendimento inteiro. Casa é uma casa e um terreno. Sobrados e Geminados usam o mesmo cadastro de quadras, e a diferença entre eles é a classificação comercial.

## Decisões fechadas

| Tema | Decisão |
|------|---------|
| Forma | `vertical`, `subdivision`, `house`, `townhouse`, `semi_detached`. O valor `house_and_lot` migra para `semi_detached`. |
| Rótulos | Casa, Sobrados, Geminados. Edifício e Loteamento permanecem. |
| Casa | Uma unidade. Ficha de terreno e ficha de casa no empreendimento. Sem lista de quadras e sem pavimentos. |
| Sobrados e Geminados | Duas ou mais unidades, em uma quadra ou em várias. O mesmo cadastro. |
| Parede | Geminados compartilham a parede lateral. Sobrados são construção independente. O cadastro não liga unidade com unidade. |
| Pavimentos | Sem campo. Um ou dois pavimentos continuam sendo uma unidade. |
| Categoria do lote | Sai. O tipo do empreendimento substitui casa, sobrado e geminada no lote. |
| Troca de forma | Só sem torre, sem quadra e sem unidade. |
| Já gravado | `house_and_lot` vira Geminados. A categoria antiga do lote se perde. |
| Fora | Loteamento, edifício, coluna dupla do loteamento, vínculo de par, quantidade de pavimentos. |

## Requisitos

- `REQ-TIPO-001`: A forma persistida é `vertical`, `subdivision`, `house`, `townhouse` ou `semi_detached`.
- `REQ-TIPO-002`: Empreendimento `house_and_lot` passa a `semi_detached`. A categoria do lote deixa de ser gravada e deixa de ser lida.
- `REQ-TIPO-003`: Casa grava uma unidade, com ficha de terreno e ficha de casa. Uma segunda unidade responde 422.
- `REQ-TIPO-004`: A tela e o contrato de Casa não listam quadras nem pavimentos. Reserva, proposta e contrato usam essa unidade.
- `REQ-TIPO-005`: Sobrados e Geminados gravam quadras e lotes com a ficha atual do lote, sem categoria. Os dois recusam coluna dupla.
- `REQ-TIPO-006`: Salvar a estrutura de Sobrados ou Geminados, e publicar esses tipos, exige pelo menos duas unidades.
- `REQ-TIPO-007`: A forma muda só sem torre, sem quadra e sem unidade. Com qualquer um desses, a API responde 422.
- `REQ-TIPO-008`: Menu, lista, site, corretor e texto do contrato mostram Casa, Sobrados ou Geminados a partir da forma.
- `REQ-TIPO-009`: Edifício e Loteamento permanecem. A coluna dupla continua válida só no loteamento.
- `REQ-TIPO-010`: Quadra dupla já gravada em empreendimento que vira Geminados passa a uma fileira, na ordem em que os lotes já eram lidos.
- `REQ-TIPO-011`: Um sobrado isolado é cadastrado como Casa. Cinco casas térreas independentes são cinco empreendimentos Casa.

## Fora de escopo

- Remover a coluna dupla do loteamento.
- Campo de quantidade de pavimentos.
- Vínculo de qual unidade divide parede com qual.
- Misturar Casa, Sobrados e Geminados no mesmo empreendimento.
- Mudar preço, reserva, proposta, contrato, vagas informativas ou data de entrega.
