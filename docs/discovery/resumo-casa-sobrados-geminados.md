# Resumo do Entendimento — Casa, Sobrados e Geminados

## Problema e objetivo

O empreendimento deixa de classificar casa, sobrado e geminado como categoria de cada lote. A construtora escolhe o tipo comercial do empreendimento: Casa, Sobrados ou Geminados. Esse tipo é o que o site e o corretor mostram.

Geminados e Sobrados usam o mesmo cadastro de quadras. A diferença entre eles é a parede. Casa é um empreendimento de uma casa e um terreno, sem quadras e sem pavimentos.

## Sistema existente

- O menu de empreendimentos tem Edifício, Loteamento e Geminados.
- Edifício usa torres, pavimentos e unidades. Permanece assim.
- Loteamento usa quadras e lotes de terreno. Esta leva não altera o loteamento.
- O cadastro hoje chamado Geminados grava várias quadras e, em cada lote, uma ficha de terreno e uma ficha de casa. A categoria casa, sobrado ou geminada fica no lote. Dá para misturar as três na mesma quadra.
- A tela já grava cada quadra como uma fileira. A escolha de coluna simples ou coluna dupla não aparece para a construtora. A API do loteamento ainda aceita a segunda coluna; esta leva não mexe nisso.
- O que se vende é a unidade. Preço, status, publicação, acesso do corretor, reserva, proposta e contrato já apontam para ela.
- Empreendimento já gravado nesse cadastro entra como Geminados. O rótulo de sobrado ou casa que estava no lote se perde.

## Restrições organizacionais

- PREMISSA: mesmo monorepo, tenancy, permissões e portais atuais.
- PREMISSA: sem prazo, volume ou orçamento novos.

## Atores

- Construtora (quem tem `buildings.manage`): escolhe o tipo e cadastra a casa ou as quadras. Quem só visualiza não cadastra.
- Corretor: reserva a unidade. Não cadastra quadra nem casa.
- Visitante do site: vê o empreendimento publicado com o tipo comercial.
- Admin: sem tela nova.

## Requisitos funcionais

1. O menu de novo empreendimento oferece Edifício, Loteamento, Casa, Sobrados e Geminados.
2. Edifício e Loteamento seguem como estão.
3. Casa, Sobrados e Geminados são tipos do empreendimento. O empreendimento inteiro é de um tipo só.
4. Casa é uma casa e um terreno. Terreno e casa ficam no próprio empreendimento. Não há lista de quadras, pavimentos nem unidades. Não dá para incluir uma segunda casa.
5. Sobrados e Geminados têm duas ou mais unidades e usam quadras. O empreendimento pode ter uma quadra ou várias. Quadra única é uma fileira de unidades lado a lado.
6. Cada unidade de Sobrados e Geminados tem a ficha que o lote já tem: número, área, frente, profundidade, esquina, área construída, quartos, suítes, banheiros, lavabos, sacadas, vagas, posição solar, acabamentos, preço e status. Não há categoria dentro da unidade.
7. A Casa usa essa mesma ficha, uma vez, no empreendimento.
8. Um sobrado isolado, num terreno só, é cadastrado como Casa.
9. A troca entre Casa, Sobrados e Geminados só vale enquanto não existe unidade. Com unidade, o tipo permanece.
10. Site e corretor mostram a classificação Casa, Sobrados ou Geminados.
11. Reserva, proposta e contrato usam a unidade. Na Casa, essa unidade é a única.

## Requisitos não funcionais

- PREMISSA: isolamento por tenant, login e permissões atuais permanecem.
- PREMISSA: sem SLA, teto de quadras ou integração nova.
- PREMISSA: identificadores continuam UUID.

## Regras de negócio

- O que distingue Geminados de Sobrados é a parede. Geminados compartilham a parede lateral. Sobrados são construção independente, sem parede compartilhada.
- Os dois podem ter um ou dois pavimentos. A casa inteira é uma unidade. Não existe navegação por pavimento e não existe campo de quantidade de pavimentos. O tipo comercial carrega essa classificação.
- No Geminados, a fileira pode ter mais de um par. Numa fileira de cinco, a unidade do meio divide parede com os dois lados. Cada casa é uma unidade vendida. O cadastro não liga qual unidade divide parede com qual. A ordem na fileira basta.
- No mesmo empreendimento, todas as unidades seguem o mesmo fato: ou todas compartilham parede, ou todas são sobrados independentes.
- Casa tem somente uma unidade, casa e terreno. Cinco casas térreas independentes, lado a lado, são cinco empreendimentos Casa. A resposta anterior, de um empreendimento Casa com cinco unidades, fica substituída por esta regra.
- Vaga da casa continua quantidade na ficha, 1 ou 2, sem estoque de garagem.
- PREMISSA: cópia de ficha, trava de unidade com reserva, venda ou reserva cancelada, preço INCC ou fixo e data de entrega seguem as regras já válidas para o lote e para a unidade.

## Fluxos principais

1. **Nova Casa.** A construtora escolhe Casa, informa identidade, endereço, ficha do terreno e ficha da casa. Publica. O corretor reserva essa única unidade.
2. **Novos Sobrados ou Geminados.** A construtora escolhe o tipo, informa identidade e endereço, e monta uma ou várias quadras. Cada casa da fileira é uma unidade, com ficha própria. O corretor reserva a unidade.
3. **Troca de tipo.** Só com o empreendimento sem unidade. Depois da primeira unidade, o tipo fica.
4. **Empreendimento já gravado.** Entra como Geminados, sem a categoria antiga do lote.

## Integrações externas

- Nenhuma nova. ViaCEP, INCC, reserva, proposta e contrato permanecem como estão.

## Restrições e premissas

- PREMISSA: empreendimento já cadastrado no formulário de casas com terreno entra como Geminados.
- PREMISSA: acabamentos, vagas informativas e a trava comercial do lote permanecem como estão.
- PREMISSA: Loteamento e Edifício não mudam nesta leva.
- Decisão explícita: quantidade de pavimentos não é campo.
- Decisão explícita: Casa não agrupa várias casas.

## Riscos identificados

- Um sobrado isolado aparece como Casa. O site não tem outro dado para dizer que a construção tem dois pavimentos. A classificação comercial é a Casa, por decisão desta descoberta.
- Nada na estrutura impede cadastrar uma fileira independente como Geminados, ou uma fileira com parede compartilhada como Sobrados. O tipo é a classificação informada pela construtora.
- Empreendimentos antigos com lotes mistos perdem o rótulo de sobrado ou casa do lote ao entrar como Geminados.
- A API do loteamento ainda aceita grade de duas colunas. Fica fora desta leva. Mexer nisso aqui mistura outro formulário.

## Lacunas / decisões pendentes

- Nenhuma decisão crítica além das premissas acima. A confirmação deste resumo as aceita.

---
**Confirmado em 09/12/2026.** Arquitetura em `.specs/features/building-commercial-types/`. Implementação só depois do plano aceito.
