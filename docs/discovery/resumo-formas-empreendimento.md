# Resumo do Entendimento — Formas do empreendimento

## Problema e objetivo

Hoje todo empreendimento nasce como edifício: torres, pavimentos e unidades. A construtora também vende loteamento e casas com terreno. Os dois precisam entrar no mesmo cadastro, com a escolha da forma no momento de criar o empreendimento, e com o gestor cadastrando quadras e lotes.

O que se vende segue o fluxo da unidade do edifício: preço, status, publicação, acesso do corretor, reserva, proposta e contrato. Loteamento e casas com terreno têm formulários próprios, para cada processo poder evoluir sem arrastar o outro.

## Sistema existente

- O wizard atual cadastra edifício: nome, finalidade (residencial, comercial, misto), preço INCC ou valor fixo, endereço, torres, pavimentos e unidades.
- O rótulo atual "Tipo de empreendimento" é a finalidade. A forma é outra escolha.
- Unidade tem status disponível, pré-reserva, reservada, vendida e indisponível.
- Copiar unidade no edifício leva as características e deixa de fora identidade, código e status. A reserva não vai junto.
- Unidade vendida ou com reserva, inclusive cancelada, não pode ser removida nem sumir numa remontagem. A torre que a contém também não sai.
- A proposta tem valor do terreno opcional, separado do preço da unidade.
- Não existe quadra, lote nem casa. Nada disso está no roadmap.
- A estrutura de pavimentos do edifício já está na `main`. Esta feature parte desse código e não mexe em torre nem pavimento.

## Restrições organizacionais

- Mesmo monorepo, tenancy, permissões e portais atuais.
- Sem prazo, volume ou orçamento novos informados.

## Atores

- Construtora (quem tem `buildings.manage`): escolhe a forma e cadastra quadras e lotes. Quem só visualiza (`buildings.view`) não cadastra.
- Corretor: reserva o lote como reserva uma unidade. Não cadastra quadra nem lote.
- Visitante do site: vê o empreendimento publicado.
- Admin: sem tela nova.

## Requisitos funcionais

1. Ao criar um empreendimento, a construtora escolhe uma forma: Edifício, Loteamento ou Casas com terreno.
2. Edifício segue o wizard atual, com torres e unidades.
3. Loteamento e casas com terreno têm formulários próprios. Os dois cadastram quadras e lotes. O de casas com terreno também cadastra a ficha da casa.
4. A forma pode mudar enquanto o empreendimento não tem torre nem lote. Com torre ou lote, a forma fica.
5. No loteamento e em casas com terreno, a quadra ocupa o lugar da torre. Dá para inserir várias quadras no mesmo empreendimento.
6. Cada quadra nasce simples ou dupla. Uma quadra não mistura os dois modelos. O empreendimento pode ter as duas, por exemplo quatro quadras, duas simples e duas duplas.
7. Quadra simples é uma coluna de lotes. Quadra dupla tem até duas colunas. O gestor informa quantos lotes a quadra tem e também insere, remove e copia um lote por vez.
8. Na quadra dupla, os lotes ocupam a grade da esquerda para a direita e descem para a linha seguinte. A última linha pode ter um lote só.
9. Cada lote é um item vendido, com número e ficha próprios.
10. A ficha copia e cola entre lotes como a unidade copia entre unidades do edifício: vão as características; número, status e reserva ficam no lote de origem.
11. No loteamento, a ficha do lote é número, área em m², frente, profundidade, esquina, preço e status.
12. Em casas com terreno, o lote tem essa ficha de terreno e a ficha da casa no mesmo item. A casa tem categoria casa, sobrado ou geminada. As três usam os mesmos campos: área construída, quartos, suítes, banheiros, lavabos, sacadas, vagas informativas (1 ou 2), posição solar e acabamentos. Um ou dois pavimentos da casa não mudam o cadastro.
13. Todo lote de casas com terreno nasce com casa. Não há lote só de terreno nesse tipo. O preço do par é um só.
14. A vaga da casa é quantidade na ficha. Não há vaga anexada nem estoque de garagem.
15. Finalidade, modo de preço, publicação, acesso do corretor, reserva, proposta e contrato valem para o lote como valem para a unidade do edifício.
16. Lote com reserva não edita os dados e não pode ser removido. Quadra que contém esse lote não pode ser removida. O mesmo vale para lote vendido e para lote que teve reserva cancelada.
17. Lote livre na mesma quadra continua editável. Dá para incluir lote novo numa quadra que já tem lote travado.

## Requisitos não funcionais

- Isolamento por tenant, login e permissões atuais permanecem.
- Identificadores continuam UUID.
- Sem SLA, teto de quadras ou integração nova.
- Mapa, memorial, matrícula, ruas, rede e a diferença jurídica entre loteamento e condomínio de lotes ficam fora desta leva.

## Regras de negócio

- Uma forma por empreendimento.
- Quadra simples:

```text
lote
lote
lote
```

- Quadra dupla, com inserção de um lote por vez:

```text
lote lote
lote lote
lote lote
lote
```

- Geminada é categoria do lote em casas com terreno. A quadra dupla só desenha duas colunas. Um lote de quadra simples também pode ser geminada, sobrado ou casa.
- Loteamento não tem categoria de casa nem vagas.
- Esquina é sim ou não.
- O preço vendido é o preço do lote. O valor do terreno da proposta continua opcional e não substitui esse preço.
- Copiar um lote travado gera outro lote livre, com a ficha e sem a reserva.

## Fluxos principais

1. **Novo empreendimento.** A construtora escolhe a forma. Edifício abre o wizard atual. Loteamento abre o formulário de quadras e lotes. Casas com terreno abre o formulário de quadras, lotes e casa.
2. **Montar a quadra.** Escolhe simples ou dupla, informa a quantidade e ajusta lote a lote. Copia a ficha de um lote para outro.
3. **Venda.** O corretor reserva o lote. Proposta e contrato seguem a unidade. Em casas com terreno, o item reservado é o par, com um preço.
4. **Edição.** Forma só muda com a estrutura vazia. Lote livre edita. Lote com reserva, venda ou reserva cancelada fica travado, junto com a remoção da quadra dele.

## Integrações externas

- Nenhuma nova. ViaCEP, INCC, proposta, reserva e contrato permanecem como estão.

## Restrições e premissas

- PREMISSA: empreendimento já cadastrado é edifício.
- PREMISSA: "preset de modelo" é a escolha simples ou dupla ao inserir a quadra. Não há catálogo de modelos salvo entre empreendimentos.
- PREMISSA: o modelo da quadra não muda depois que ela tem lote. Trocar exige quadra vazia.
- PREMISSA: cada lote tem número próprio. As duas colunas não compartilham número.
- PREMISSA: acesso do corretor e publicação continuam no empreendimento inteiro.
- PREMISSA: sem prazo novo e sem teto de quadras ou lotes nesta leva.
- Decisão explícita: matrícula fica para depois, nos dois tipos.

## Riscos identificados

- Loteamento e casas com terreno nascem parecidos e os formulários são separados de propósito. Unificar os dois num formulário só com uma seção de casa bloqueia a evolução que a construtora pediu.
- Reserva cancelada travar edição e exclusão para sempre impede corrigir o lote depois de um interesse desfeito. A trava segue a da unidade do edifício; se passar a valer só para reserva ativa ou venda, este resumo muda.
- A feature aberta de pavimentos mexe no wizard do edifício. Loteamento e casas não mudam torre nem pavimento; a entrada da criação passa a escolher a forma antes desse wizard.
- Quadra dupla com muitos lotes e cópia de ficha aumenta o payload da estrutura, no mesmo padrão das torres copiadas.

## Lacunas / decisões pendentes

- Nenhuma decisão crítica além das premissas acima. A confirmação deste resumo as aceita.

---
**Confirmado em 30/11/2026.** Arquitetura em `.specs/features/building-forms/`. Implementação só depois do plano aceito.
