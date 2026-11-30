# Resumo do Entendimento — Estrutura de pavimentos

## Problema e objetivo

O mapa de pavimentos trata o hall como andar removível, permite finalidade residencial nele e força garagem em tudo que fica abaixo. A categoria do empreendimento (residencial, comercial, misto) não restringe a finalidade dos pavimentos. Na reserva, o corretor escolhe vagas de qualquer garagem do empreendimento, e a vaga não pode ser vendida sozinha.

Objetivo: fixar o hall de entrada, separar o estoque de garagem por pavimento, permitir pré-atribuição e escolha na venda, e alinhar as finalidades à categoria do empreendimento.

## Sistema existente

- Mapa em `frontend/src/apps/builder/components/StructureFloorMap.tsx` e regras em `frontend/src/apps/builder/lib/floor-stack.ts`.
- Finalidades atuais: `hall`, `residential`, `commercial`, `garage`. O hall nasce no número 1, sem unidades. Tudo abaixo do hall vira garagem. O número 0 existe como térreo.
- Categoria do empreendimento (`residential`, `commercial`, `mixed`) é escolhida em `BuildingWizardIdentityStep` e não filtra a finalidade dos pavimentos.
- Vaga é uma unidade em pavimento `garage`. A reserva atrela 0..N vagas de qualquer garagem do empreendimento (`reservation_garage_units`). Vaga não é item principal de reserva.
- Há empreendimentos de teste com andar 0 e com hall no 1. Nada está em produção. Os dados de teste podem ser alterados direto no banco.

## Restrições organizacionais

- Mesmo monorepo e os mesmos portais (construtora e corretor).
- Sem prazo nem orçamento informados.
- Dados atuais são de teste. Ajuste direto no banco é aceitável.

## Atores

- **Gestor da construtora:** define categoria, pavimentos, estoque de garagem de cada pavimento, vagas pré-atribuídas e a marca "sem vaga". Desvincula vaga que ainda não está em reserva ou venda.
- **Corretor:** na venda da unidade, leva as vagas já atribuídas e pode incluir vagas livres do estoque permitido. Vende vaga avulsa quando ela não tem vínculo com unidade. Não atribui garagem a unidade marcada como "sem vaga".

## Requisitos funcionais

1. Cada torre tem um único hall de entrada, no térreo, e esse pavimento não pode ser removido.
2. O hall não aceita unidade residencial. Pode ficar só como hall, pode ter vagas de garagem no mesmo pavimento e, quando a categoria permite comercial, pode ter unidades comerciais.
3. Unidades comerciais do hall usam os códigos 101, 102, 103…
4. Subsolo é pavimento de garagem com número negativo (−1, −2, …).
5. Andares acima do térreo usam os números 2, 3, 4… Não existe andar armazenado com número 1. O 2 é o 2º pavimento (códigos 201, 202…). O 3 é o 3º (301, 302…).
6. Andar 2, 3 e seguintes pode ser residencial, comercial ou garagem, conforme a categoria.
7. Empreendimento residencial não oferece finalidade nem unidade comercial. Empreendimento comercial não oferece finalidade nem unidade residencial. Misto oferece as duas. Hall e garagem existem nos três.
8. Trocar a categoria fica bloqueado enquanto existir pavimento da outra finalidade.
9. No pavimento residencial ou comercial, o gestor escolhe um ou mais pavimentos de garagem que formam o estoque (subsolos, hall e andares de garagem). Vários pavimentos podem apontar para o mesmo estoque. O pavimento também pode não ter garagem ligada.
10. Na unidade, dentro desse estoque, são possíveis e combináveis: nenhuma vaga ("sem vaga"), vagas concretas já atribuídas, escolha livre na venda e escolha restrita a um pavimento de garagem.
11. Não há teto de quantidade. O limite é o estoque livre. Vaga presa a uma unidade não entra no estoque de outra.
12. Unidade marcada como "sem vaga" não leva garagem na venda. Nas demais, a venda inclui as vagas já atribuídas e o corretor pode acrescentar vagas livres do estoque permitido.
13. Vaga sem vínculo com unidade pode ser vendida sozinha, no mesmo fluxo de reserva e venda, como item principal. Vaga atribuída pode ser desvinculada e, depois disso, vendida sozinha.

## Requisitos não funcionais

- Mesma autenticação, mesmo tenant e os mesmos portais.
- Uma vaga não pode ficar ao mesmo tempo livre, presa a uma unidade e vendida.
- Sem meta de desempenho, SLA ou volume além do que o wizard e a reserva já suportam.

## Regras de negócio

- Número armazenado: … −2, −1, 0, 2, 3, 4. O 0 é o térreo e o 1º pavimento. O 1 não é um andar.
- Código de unidade habitável ou comercial: ordinal do pavimento + posição. Hall/térreo comercial = 101, 102. 2º pavimento = 201, 202. 3º = 301, 302.
- Hall: um por torre, sempre no 0, não removível, sem unidade residencial.
- Subsolo é garagem.
- Estoque de garagem do pavimento define de onde a unidade e o corretor podem tirar vaga. A unidade pode restringir isso a um pavimento desse estoque.
- "Sem vaga" bloqueia garagem na venda, mesmo que o pavimento tenha estoque.
- Vaga com vínculo exclusivo não é estoque livre e não é vendida sozinha.
- Categoria incompatível com a finalidade do pavimento não é gravada por cima. A troca espera o pavimento ser ajustado.

## Fluxos principais

1. **Montar a torre.** O gestor cria o hall no térreo. Acrescenta subsolos (−1, −2…) e andares 2, 3… Escolhe a finalidade permitida pela categoria.
2. **Ligar a garagem.** No pavimento residencial ou comercial, escolhe os pavimentos de garagem do estoque, ou deixa sem garagem.
3. **Configurar a unidade.** Marca "sem vaga", prende vagas concretas, restringe a um pavimento de garagem, ou deixa a escolha para a venda. Pode combinar vaga já presa com escolha livre na venda.
4. **Vender a unidade.** Unidade "sem vaga" segue sem garagem. As outras entram com as vagas presas, e o corretor inclui vagas livres do estoque, sem quantidade máxima além do que estiver livre.
5. **Vender a vaga sozinha.** Se a vaga não tem vínculo, o corretor a reserva e vende como item principal. Para vender uma vaga presa, o gestor desvincula antes.

## Integrações externas

- Nenhuma integração nova. O fluxo interno de reserva e venda passa a aceitar a vaga como item principal quando ela não tem vínculo.

## Restrições e premissas

- Dados de teste podem ser reescritos no banco. Não há migração de produção.
- Subsolo não é residencial nem comercial.
- Unidade nova nasce sem vaga presa e sem a marca "sem vaga". Se o pavimento tem estoque, o corretor pode escolher na venda. Se o pavimento não tem estoque, a unidade não recebe garagem.
- Desvincular só é permitido enquanto a vaga não está em reserva ou venda.
- Vaga reservada ou vendida sai do estoque livre.
- No hall de empreendimento comercial ou misto, unidades comerciais e vagas de garagem podem coexistir. No residencial, o hall fica só como hall e/ou com vagas.
- Código de vaga de subsolo permanece `S1-01`, `S2-01`, no padrão já usado.

## Riscos identificados

- O código 101 do hall comercial não usa o número armazenado 0. A geração atual de código usa o número do andar e precisa passar a usar o ordinal (1º pavimento → 1).
- O mapa atual força garagem abaixo do hall e coloca o hall no número 1. Essa regra deixa de valer.
- Venda avulsa da vaga inverte a regra atual, em que a vaga só entra na reserva de outra unidade.
- Sem teto por unidade, uma venda pode consumir todas as vagas livres do estoque ligado àquele pavimento.

## Lacunas / decisões pendentes

- Código das vagas que ficam no hall, para não colidir com 101, 102. Premissa sugerida: `V01`, `V02`.
- Código das vagas quando o andar 2, 3… é garagem. Premissa sugerida: o mesmo ordinal do andar (`201`, `301`), já que o andar inteiro é garagem e não há unidade habitável nele.

---
**Aguardando sua confirmação antes de iniciar arquitetura ou implementação.**
