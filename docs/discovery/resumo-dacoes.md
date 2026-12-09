# Resumo do Entendimento — Dações da construtora

Confirmado em 2026-12-08. Arquitetura aprovada em `.specs/features/dations/design.md`. Tarefas em `.specs/features/dations/tasks.md`.

## Problema e objetivo

A construtora recebe ou compra imóveis usados fora do estoque de unidades novas. Exemplo: vende uma unidade de R$ 500 mil e aceita um imóvel de R$ 200 mil no negócio, ou compra um usado sem relação com unidade. Esse imóvel precisa ser cadastrado no admin da construtora.

Nesta entrega o cadastro vive só no portal da construtora. O portal Diadimoveis ainda não existe e não recebe nada. Publicar guarda o status na própria ficha.

## Sistema existente

- O portal da construtora cadastra empreendimento novo (edifício, loteamento, casas com terreno), com unidades, preço e publicação no site atual.
- Dação é outro cadastro. Não usa torre, unidade, reserva, proposta nem contrato.
- O empreendimento novo e a edição usam formulário com etapas no rodapé. O CEP consulta o ViaCEP e preenche logradouro, bairro, cidade e UF.
- Características numéricas da unidade (área, dormitórios, suítes, banheiros, vagas) são campos próprios. Adicionais (piscina, academia, água quente e os demais) vêm de um catálogo único, sem separação por tipo de imóvel.
- Permissões da construtora são por pessoa. Quem não tem a permissão não vê o item no menu. O usuário principal da construtora nasce com o conjunto completo.
- Fotos de empreendimento aceitam JPEG, PNG e WebP. A galeria do empreendimento também tem planta e situação inativa. Dação não copia esses dois.

## Restrições organizacionais

- Mesmo monorepo, tenancy e portal da construtora.
- Sem prazo, volume ou orçamento novos informados.
- Sem ferramenta externa nova. O ViaCEP já usado no empreendimento serve o endereço.

## Atores

- Usuário da construtora com a permissão nova de gerir dações: lista, cria, edita, publica, volta para rascunho e exclui.
- Usuário principal da construtora: já recebe essa permissão no cadastro.
- Demais pessoas da equipe: só veem o módulo se alguém marcar a permissão na equipe.
- Usuário sem a permissão: não vê o módulo.
- Corretor, visitante do site e admin da plataforma: sem tela de dação nesta entrega.

## Requisitos funcionais

1. Módulo Dações no admin da construtora, com listagem, criação, edição e exclusão.
2. Uma permissão cobre ver, criar, editar, publicar e excluir. Sem ela, o menu não aparece.
3. A ficha nasce sem unidade, reserva ou venda associada.
4. Tipos desta entrega: terreno, casa e apartamento.
5. Novo e edição abrem o mesmo formulário, com quatro abas no rodapé: Geral, Características, Descrição e Fotos. Dá para abrir qualquer aba sem percorrer as anteriores.
6. Salvar rascunho vale incompleto. A pessoa sai e continua na mesma ficha.
7. A listagem identifica a ficha pelo endereço. Com bairro: "Casa no bairro Santo Antão em Bento Gonçalves". Sem bairro, só com cidade: "Apartamento em Bento Gonçalves".
8. A busca da lista é por esse texto de endereço.
9. Aba Geral: tipo, valor em reais, endereço e patrimônio.
10. Endereço: CEP, logradouro, número, complemento, bairro, cidade e UF. O CEP preenche logradouro, bairro, cidade e UF. A pessoa pode corrigir. Complemento é opcional. Número entra no endereço completo; quando não houver, informa "s/n".
11. Valor do imóvel é opcional, só em reais, sem INCC. Publicar não exige valor.
12. Patrimônio, tudo opcional: ocupação (vago, ocupado ou alugado), ônus (livre ou com dívida, com texto curto da dívida), número da matrícula, nome do antigo proprietário e CPF do antigo proprietário.
13. Aba Características muda com o tipo.
    - Terreno: área total em m², topografia (plano, aclive ou declive) e murado (sim ou não).
    - Casa: área do terreno, área construída, dormitórios, suítes, banheiros e vagas.
    - Apartamento: área privativa, dormitórios, suítes, banheiros, vagas, andar e nome do condomínio.
14. Os adicionais são os do catálogo já existente. Os mesmos itens aparecem para terreno, casa e apartamento.
15. Ao trocar o tipo, os números do tipo anterior saem. Adicionais, descrição, fotos, endereço e patrimônio permanecem.
16. Descrição é texto livre e opcional. Sem geração por IA nesta entrega.
17. Fotos formam uma galeria. A primeira é a capa. Várias imagens, nos mesmos tipos do empreendimento (JPEG, PNG e WebP). Sem planta em PDF e sem separação interno/externo.
18. Publicar exige endereço completo e ao menos uma foto. Descrição, valor e patrimônio não bloqueiam.
19. Publicada, a ficha continua editável e excluível por quem tem a permissão.
20. Se a edição tirar a última foto ou o endereço deixar de estar completo, a ficha volta para rascunho.
21. Excluir remove a ficha e as fotos, em rascunho ou publicada.
22. Há ação explícita para voltar de publicado para rascunho.

## Requisitos não funcionais

- Isolamento por tenant igual ao restante do portal da construtora.
- CPF, nome do antigo proprietário, matrícula e ônus ficam só no admin da construtora. Não entram em site, corretor nem em um futuro payload público.
- Sem SLA, volume alvo ou disponibilidade diferentes dos atuais.
- Publicar não envia a ficha ao site atual nem ao Diadimoveis.

## Regras de negócio

- Dação e unidade não se misturam nesta entrega.
- Não há campo de origem (recebido em negócio ou compra direta).
- Status são dois: rascunho e publicado.
- Endereço completo para publicar: CEP, logradouro, número, bairro, cidade e UF.
- A capa é sempre a primeira foto da galeria.
- O rótulo da lista usa tipo, bairro quando existir, e cidade. Não há nome interno.

## Fluxos principais

1. Quem tem permissão abre Dações e vê a lista, com rótulo de endereço, tipo, valor e status. Acha a ficha pelo endereço.
2. Criar abre o formulário na aba Geral. Salvar guarda rascunho mesmo incompleto.
3. A pessoa percorre Geral, Características, Descrição e Fotos na ordem que quiser, sai e volta na mesma ficha.
4. Editar abre o mesmo formulário.
5. Publicar só segue com endereço completo e uma foto. O status fica publicado no admin.
6. Voltar para rascunho, ou quebrar endereço ou foto, tira a ficha de publicado.
7. Excluir pede confirmação e apaga a ficha nos dois status.

## Integrações externas

- ViaCEP: consulta de CEP, mesma direção já usada no empreendimento. Preenche logradouro, bairro, cidade e UF.
- Catálogo de adicionais: leitura do cadastro interno já existente.
- Diadimoveis: fora desta entrega. Nenhum envio.
- Unidades, reservas e site público atual: sem integração.

## Restrições e premissas

- Filtro de adicionais por tipo fica para depois. Nesta entrega o catálogo inteiro aparece nos três tipos.
- Situação "inativo" do empreendimento não entra. Só rascunho e publicado.
- Número ausente é informado como "s/n" para o endereço contar como completo.
- Trocar o tipo apaga só os números daquele tipo.
- A permissão nova entra no cadastro do usuário principal e na tela de equipe, no mesmo mecanismo das permissões atuais.
- Sem campo de origem nesta entrega.

## Riscos identificados

- "Publicar" no empreendimento significa aparecer no site. Em dação, publicar só muda o status interno. A implementação precisa deixar isso visível na tela, para ninguém achar que o imóvel foi ao ar.
- CPF e dados de patrimônio na mesma ficha que um dia irá ao Diadimoveis. Esses campos permanecem internos quando o portal existir.
- Anúncio futuro pode sair sem preço, porque o valor não bloqueia a publicação.
- Sem vínculo com a unidade, a construtora não recupera qual venda originou o imóvel.
- Adicional de apartamento, como piscina, também aparece em terreno até existir filtro por tipo.

## Lacunas / decisões pendentes

- Campo de origem (recebido em negócio ou compra direta), sem ligar na unidade, ficou de fora. Entra só se você confirmar.
- Prazo e volume não foram definidos.
- Filtro de adicionais por tipo, portal Diadimoveis e ponte com unidade ficam para outra entrega.

---
**Aguardando sua confirmação antes de iniciar arquitetura ou implementação.**
