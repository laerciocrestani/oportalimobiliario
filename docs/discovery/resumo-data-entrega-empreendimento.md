# Resumo do Entendimento — Data de entrega do empreendimento

## Problema e objetivo

O cadastro do empreendimento não diz quando a obra entrega. Torres do mesmo edifício entregam em meses diferentes, como no Adjunto Ferreira, com quatro torres. Loteamento e casas com terreno têm uma entrega só, de infraestrutura ou das obras.

O mostruário precisa mostrar essa previsão e, quando a construtora marcar o marco, trocar o texto para a entrega realizada. A informação é comercial e opcional. Não trava publicação, venda nem contrato.

## Sistema existente

- Não há data de entrega nem estágio de obra em empreendimento, torre ou quadra.
- A torre guarda nome, ordem e pavimentos. A quadra guarda nome, modelo e ordem.
- A forma do empreendimento é edifício (`vertical`), loteamento (`subdivision`) ou casas com terreno (`house_and_lot`).
- O card da construtora mostra torres ou quadras, pavimentos, subsolos, faixa de preço e unidades.
- Quem gerencia o empreendimento tem `buildings.manage`. Quem só visualiza tem `buildings.view`. O corretor não altera o empreendimento. Ele lida com reservas.
- O site público, o portal do corretor e o painel da construtora já exibem o empreendimento publicado. Este resumo não cria portal novo.
- O contrato de compra e venda continua apontando o prazo do memorial descritivo. Esta data não entra nele.

## Restrições organizacionais

- Mesmo monorepo, tenancy, permissões e portais atuais.
- Sem prazo, volume ou orçamento novos informados.

## Atores

- Gestor da construtora (`buildings.manage`): informa o mês e marca, ou desmarca, pronto para morar.
- Quem só visualiza o empreendimento (`buildings.view`): lê a data e não altera.
- Corretor: lê a data nos mostruários do portal. Não altera empreendimento. Continua só nas reservas.
- Visitante do site: lê a data no empreendimento publicado.
- Admin: sem tela nova.

## Requisitos funcionais

1. No edifício, cada torre tem o seu mês de entrega e o seu marco pronto para morar.
2. No loteamento e nas casas com terreno, o empreendimento tem um mês de entrega e um marco pronto para morar. A quadra não tem data própria.
3. Os dois campos são opcionais. O empreendimento publica sem eles. Empreendimento já cadastrado recebe a data depois, sem migração obrigatória.
4. A precisão é mês e ano. Não há dia.
5. Enquanto o marco está desmarcado, o texto é `entrega dez/2027`. Com o marco marcado, o texto é `entregue em dez/2027`. O mês usado é o que estiver gravado naquele momento.
6. Lançamento e em obras não têm rótulo próprio. Os dois são a ausência do marco.
7. A construtora altera o mês a qualquer momento, com ou sem unidade vendida, para antecipar ou adiar. A alteração substitui o mês anterior. Não há histórico.
8. O card e a ficha mostram a data no painel da construtora, no portal do corretor e no site público.
9. Mesma situação e um mês só: uma frase (`entrega dez/2027` ou `entregue em dez/2027`).
10. Mesma situação e meses diferentes: a faixa, do mais cedo ao mais tarde (`entrega jun/2027 a dez/2028` ou `entregue em mar/2026 a dez/2028`).
11. Situações diferentes no mesmo edifício: uma frase por grupo, separadas por ` · `. Exemplo: `entregue em mar/2026 · entrega dez/2028`.
12. No loteamento e nas casas com terreno não há faixa. Há uma frase só, ou nenhuma.

## Requisitos não funcionais

- A data segue o isolamento por tenant já usado no empreendimento.
- Não é dado pessoal. Não muda o contrato, a reserva, o status da unidade nem dispara aviso ao corretor ou ao comprador.
- Não exige disponibilidade diferente da do cadastro do empreendimento.

## Regras de negócio

- A data mora onde a entrega mora: na torre do edifício; no empreendimento, para as outras formas.
- O marco mora no mesmo lugar da data. Uma torre pode estar pronta e outra não.
- Venda de unidade não congela o mês.
- Sem mês, não há frase. Torre sem mês fica de fora da faixa e da lista de frases. Se nenhuma torre tem mês, o edifício não mostra entrega.
- Meses iguais na mesma situação viram uma frase só, não uma faixa.
- A ordem da faixa e das frases é cronológica, do mês mais cedo ao mais tarde.
- Desmarcar pronto para morar volta o texto para `entrega`, no mês que continuar gravado.

## Fluxos principais

1. O gestor abre o edifício, informa o mês de cada torre e deixa o marco desmarcado. Os mostruários mostram a previsão. Se os meses divergem, mostram a faixa.
2. Uma torre fica pronta. O gestor marca o marco dessa torre. A frase dela passa a `entregue em`. As outras torres continuam em `entrega`. O card junta as frases com ` · `.
3. A obra antecipa. O gestor troca o mês. O mostruário passa a usar o mês novo. O mês antigo não fica guardado.
4. Loteamento ou casas com terreno: o gestor informa um mês no empreendimento e, quando couber, marca o marco. O mostruário mostra uma frase.
5. Empreendimento sem mês permanece no ar. O mostruário não reserva espaço de texto para a entrega.

## Integrações externas

- Nenhuma.

## Restrições e premissas

- O texto curto usa `dez/2027`, não `dez de 2027`.
- Torre sem mês é omitida da agregação. Não aparece “entrega a definir”.
- Não se guarda a previsão original depois que o mês muda.
- A data não alimenta o prazo do contrato nem o memorial.
- Admin não ganha tela nova.
- Não há estágio além do sim/não pronto para morar.

## Riscos identificados

- Trocar o mês apaga a promessa anterior. Quem vendeu com `entrega jun/2027` não vê, no sistema, que a data mudou. Mitigação pendente só se o histórico for pedido depois.
- Torre sem mês some da frase. Um edifício com uma torre datada e outra vazia parece ter uma entrega só. A premissa acima aceita isso.
- O contrato continua com o prazo do memorial, que pode divergir do mês exibido no mostruário. A premissa acima aceita isso.

## Lacunas / decisões pendentes

- Nenhuma decisão de produto em aberto. As premissas acima estão aceitas até correção deste resumo.

---
**Aguardando sua confirmação antes de iniciar arquitetura ou implementação.**
