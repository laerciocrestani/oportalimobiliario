---
branch: feature/building-floor-structure
status: done
depends_on: building-wizard-redesign, reservation-garage-spots, buildings, reservations
source: docs/discovery/resumo-estrutura-pavimentos.md
---

# Feature: estrutura de pavimentos

## Objetivo

O mapa de pavimentos trata o hall como andar removível, aceita unidade residencial nele e força garagem em tudo que fica abaixo. A categoria do empreendimento (`residential`, `commercial`, `mixed`) não restringe a finalidade do pavimento. Na reserva, o corretor escolhe vagas de qualquer garagem do empreendimento, e a vaga não pode ser vendida sozinha.

Esta feature fixa o hall no térreo, separa o estoque de garagem por pavimento, permite pré-atribuição e escolha na venda, e alinha as finalidades à categoria. Dados atuais são de teste e podem ser reescritos. Não há migração de produção.

## Decisões fechadas

Premissas do discovery, travadas nesta spec:

| Tema | Decisão |
|------|---------|
| Número armazenado | `… -2, -1, 0, 2, 3, 4`. O `0` é o térreo e o 1º pavimento. O `1` não é um andar. |
| Código habitável/comercial | Ordinal do pavimento + posição. Térreo comercial = `101`, `102`. 2º pavimento = `201`. 3º = `301`. |
| Vaga de subsolo | Permanece `S1-01`, `S2-01`. |
| Vaga no hall | `V01`, `V02`, para não colidir com `101`, `102`. |
| Andar inteiro de garagem (2, 3…) | Código pelo ordinal do andar: `201`, `301`. Não há unidade habitável nesse andar. |
| Unidade nova | Nasce sem vaga presa e sem a marca "sem vaga". |
| Teto por unidade | Não existe. O limite é o estoque livre do pavimento. |

## Requisitos

- `REQ-PAV-001`: Cada torre tem um único hall, sempre no número `0`. Esse pavimento nasce com a torre e não pode ser removido.
- `REQ-PAV-002`: O hall não aceita unidade residencial. Pode ficar só como hall, pode ter vagas no mesmo pavimento e, quando a categoria permite comercial, pode ter unidades comerciais (`101`, `102`…).
- `REQ-PAV-003`: Subsolo é pavimento de garagem com número negativo (`-1`, `-2`…). Não é residencial nem comercial.
- `REQ-PAV-004`: Andares acima do térreo usam `2`, `3`, `4`…. Não existe andar armazenado com número `1`. O `2` é o 2º pavimento.
- `REQ-PAV-005`: Andar `2` e seguintes pode ser residencial, comercial ou garagem, conforme a categoria. Residencial não oferece finalidade nem unidade comercial. Comercial não oferece finalidade nem unidade residencial. Misto oferece as duas. Hall e garagem existem nos três.
- `REQ-PAV-006`: Trocar a categoria fica bloqueado (422) enquanto existir pavimento com a finalidade da outra categoria. A troca não reescreve pavimentos.
- `REQ-PAV-007`: No pavimento residencial ou comercial, o gestor escolhe zero ou mais pavimentos de garagem que formam o estoque (subsolos, hall com vagas e andares de garagem). Vários pavimentos habitáveis podem apontar para o mesmo estoque. Pavimento sem ligação não oferece garagem.
- `REQ-PAV-008`: Na unidade, dentro do estoque do pavimento, são possíveis e combináveis: marca "sem vaga", vagas concretas já atribuídas, escolha livre na venda e escolha restrita a um pavimento de garagem desse estoque. A restrição aponta para um pavimento que já pertence ao estoque.
- `REQ-PAV-009`: Não há teto de quantidade. O limite é o estoque livre. Vaga presa a uma unidade não entra no estoque de outra e não é vendida sozinha.
- `REQ-PAV-010`: Unidade marcada "sem vaga" não leva garagem na venda, mesmo que o pavimento tenha estoque. Nas demais, a venda inclui as vagas já atribuídas e o corretor pode acrescentar vagas livres do estoque permitido (estoque do pavimento, ou só o pavimento restrito da unidade).
- `REQ-PAV-011`: Vaga sem vínculo com unidade pode ser reservada e vendida sozinha, no mesmo fluxo de reserva e venda, como item principal. Vaga reservada ou vendida sai do estoque livre.
- `REQ-PAV-012`: O gestor desvincula vaga presa somente enquanto ela não está em reserva ou venda. Depois de desvinculada, ela volta ao estoque livre e pode ser vendida sozinha.
- `REQ-PAV-013`: Uma vaga está em exatamente um estado: livre, presa a uma unidade, ou em reserva/venda. Não acumula esses estados.
- `REQ-PAV-014`: Seeds e dados de teste passam a usar hall no `0` e a sequência sem o número `1`. Ajuste direto no banco de desenvolvimento é aceitável. Sem migração de produção.

## Critérios de aceite

1. WHEN o gestor monta uma torre THEN o sistema SHALL criar o hall no `0` e SHALL recusar removê-lo.
2. WHEN o gestor tenta gravar unidade residencial no hall THEN o sistema SHALL recusar.
3. WHEN a categoria é comercial ou mista e o hall tem lojas THEN o sistema SHALL numerá-las `101`, `102`… e SHALL permitir vagas `V01`, `V02` no mesmo pavimento.
4. WHEN a categoria é residencial THEN o hall SHALL permanecer só como hall e/ou com vagas, sem unidade comercial.
5. WHEN o gestor cria subsolo THEN o sistema SHALL gravar número negativo, finalidade garagem e código `S1-01`, `S2-01`.
6. WHEN o gestor acrescenta andares acima do térreo THEN o sistema SHALL usar `2`, `3`, `4`… e SHALL recusar o número `1`.
7. WHEN a categoria é residencial THEN o sistema SHALL omitir finalidade e unidade comercial. WHEN é comercial THEN SHALL omitir residencial. WHEN é mista THEN SHALL oferecer as duas, além de hall e garagem.
8. WHEN existe pavimento residencial e o gestor troca para comercial (ou o inverso) THEN o sistema SHALL responder 422 e SHALL manter a categoria atual.
9. WHEN o gestor liga o estoque de um pavimento habitável THEN a unidade e o corretor SHALL tirar vaga somente desses pavimentos. WHEN não há estoque THEN a unidade SHALL seguir sem garagem.
10. WHEN a unidade restringe a garagem a um pavimento do estoque THEN o corretor SHALL ver só as vagas livres desse pavimento.
11. WHEN a unidade está "sem vaga" THEN a reserva SHALL recusar `garage_unit_ids`.
12. WHEN a unidade tem vagas presas e estoque livre THEN a reserva SHALL incluir as presas e SHALL aceitar vagas livres adicionais do estoque permitido, sem quantidade máxima além do livre.
13. WHEN a vaga não tem vínculo THEN o corretor SHALL reservá-la e vendê-la como item principal. WHEN tem vínculo THEN o sistema SHALL recusar a venda avulsa.
14. WHEN a vaga presa não está em reserva nem venda THEN o gestor SHALL desvinculá-la. WHEN está THEN o sistema SHALL recusar.
15. WHEN uma vaga está presa, reservada ou vendida THEN ela SHALL deixar de aparecer como estoque livre de qualquer outra unidade.

## Fora desta fatia

- Migração de dados de produção e renumeração de empreendimento já vendido.
- Teto de vagas por unidade.
- Trocar vagas depois que a reserva já existe (o PATCH de vagas continua fora, como em `reservation-garage-spots`).
- Portal público, proposta PDF e contrato: não ganham campos novos além do que a reserva já carrega em `garage_units`.
- Atribuir garagem a unidade marcada "sem vaga".
- Vender vaga presa sem desvincular antes.

## Rastreio

| ID | História | Status |
|----|----------|--------|
| REQ-PAV-001 | Hall fixo no térreo | Verified |
| REQ-PAV-002 | Uso do hall | Verified |
| REQ-PAV-003 | Subsolo garagem | Verified |
| REQ-PAV-004 | Numeração sem o 1 | Verified |
| REQ-PAV-005 | Finalidade pela categoria | Verified |
| REQ-PAV-006 | Troca de categoria bloqueada | Verified |
| REQ-PAV-007 | Estoque de garagem do pavimento | Verified |
| REQ-PAV-008 | Modos da unidade | Verified |
| REQ-PAV-009 | Estoque livre exclusivo | Verified |
| REQ-PAV-010 | Venda da unidade | Verified |
| REQ-PAV-011 | Venda avulsa da vaga | Verified |
| REQ-PAV-012 | Desvincular | Verified |
| REQ-PAV-013 | Um estado por vaga | Verified |
| REQ-PAV-014 | Seeds de teste | Verified |

Cobertura: 14 requisitos, 14 mapeados em `.specs/features/building-floor-structure/tasks.md`.

## Pronto quando

- [ ] O mapa não remove o hall e não grava andar `1`.
- [ ] A categoria filtra a finalidade e a troca incompatível retorna 422.
- [ ] A reserva da unidade só enxerga o estoque ligado, respeita "sem vaga" e a restrição de pavimento.
- [ ] Vaga sem vínculo entra como item principal; vaga presa só sai do vínculo se ainda não está em reserva ou venda.
- [ ] Pest do contrato alterado, OpenAPI e Vitest do mapa e do picker passam.
