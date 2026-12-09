---
branch: feature/dations
status: in_progress
depends_on: tenancy, auth, buildings
source: docs/discovery/resumo-dacoes.md
---

# Feature: Dações da construtora

## Objetivo

Cadastrar, no admin da construtora, imóveis usados recebidos ou comprados fora do estoque de unidades. A ficha tem listagem, rascunho, edição, fotos, publicação interna e exclusão. Nesta entrega nada vai para o site atual, para o corretor nem para o Diadimoveis.

## Decisões fechadas

| Tema | Decisão |
|------|---------|
| Vínculo | A ficha nasce sem unidade, reserva ou venda. Sem campo de origem. |
| Tipos | Terreno, casa e apartamento. |
| Formulário | O mesmo no novo e na edição. Abas no rodapé: Geral, Características, Descrição e Fotos. Qualquer aba abre direto. Na edição, Excluir pede confirmação, apaga a ficha e volta para a lista. |
| Rascunho | Salva incompleto e pode ser retomado. |
| Lista | O rótulo é o endereço. Com bairro: "Casa no bairro Santo Antão em Bento Gonçalves". Sem bairro e com cidade: "Apartamento em Bento Gonçalves". Sem tipo, o rótulo usa "Imóvel". A busca é por esse endereço. A lista é paginada: 15 por página, `page` e `per_page` de 1 a 100, da atualização mais recente para a mais antiga. |
| Valor | Opcional, só em reais, sem INCC. Não bloqueia publicar. |
| Endereço | CEP, logradouro, número, complemento, bairro, cidade e UF. CEP preenche logradouro, bairro, cidade e UF. Complemento é opcional. Sem número, a pessoa informa "s/n". |
| Patrimônio | Opcional: ocupação, ônus com texto, matrícula, nome e CPF do antigo proprietário. Só no admin da construtora. |
| Características | Números fixos por tipo. Adicionais vêm do catálogo atual, iguais para os três tipos. Trocar o tipo apaga só os números daquele tipo. |
| Descrição | Texto livre, opcional, sem IA. |
| Fotos | Galeria JPEG, PNG ou WebP. A primeira é a capa. Sem planta e sem interno/externo. |
| Publicar | Exige endereço completo e ao menos uma foto. Não envia a ficha para fora. |
| Depois de publicar | Continua editável e excluível. Sem foto ou com endereço incompleto, volta para rascunho. Também dá para voltar manualmente. |
| Permissão | Uma permissão cobre ver, criar, editar, publicar e excluir. O usuário principal já recebe. Quem não tem não vê o menu. |
| Fora | Filtro de adicionais por tipo, situação inativa, Diadimoveis, ponte com unidade, campo de origem, geração de descrição por IA. |

## Requisitos

- `REQ-DAC-001`: O módulo existe só no portal da construtora.
- `REQ-DAC-002`: A permissão `dations.manage` cobre listar, ver, criar, editar, publicar, voltar para rascunho e excluir. Sem ela, a API responde 403 e o menu não aparece.
- `REQ-DAC-003`: O usuário principal da construtora recebe `dations.manage`. Os perfis parciais do seed não recebem, até alguém marcar na equipe.
- `REQ-DAC-004`: A ficha não tem chave para unidade, reserva ou venda, nem campo de origem.
- `REQ-DAC-005`: O tipo é `land`, `house` ou `apartment`. Pode ficar vazio no rascunho.
- `REQ-DAC-006`: Novo e edição usam o mesmo formulário, com as quatro abas livres no rodapé.
- `REQ-DAC-007`: Salvar rascunho aceita ficha incompleta. A pessoa sai e volta na mesma ficha.
- `REQ-DAC-008`: A lista devolve rótulo, tipo, valor e status. A busca `q` filtra por logradouro, número, bairro, cidade e UF. A resposta é paginada (`data`, `current_page`, `last_page`, `per_page`, `total`), 15 por página, com `per_page` de 1 a 100. A ordem é `updated_at` descendente e, no empate, `id` descendente.
- `REQ-DAC-009`: O CEP usa o endpoint já existente e preenche logradouro, bairro, cidade e UF. A pessoa pode corrigir.
- `REQ-DAC-010`: Endereço completo é CEP de 8 dígitos, logradouro, número, bairro, cidade e UF. Complemento não entra na conta.
- `REQ-DAC-011`: O valor é decimal em reais, opcional, maior ou igual a zero. Não usa INCC.
- `REQ-DAC-012`: Patrimônio é opcional. Ocupação: `vacant`, `occupied`, `rented`. Ônus: `clear` ou `encumbered`, com texto só quando há dívida.
- `REQ-DAC-013`: CPF, quando informado, tem 11 dígitos e dígitos verificadores válidos. A API grava só os dígitos. A lista não devolve CPF, nome do antigo proprietário, matrícula nem texto do ônus. O detalhe devolve.
- `REQ-DAC-014`: Terreno edita área total, topografia (`flat`, `uphill`, `downhill`) e murado. Casa edita área do terreno, área construída, dormitórios, suítes, banheiros e vagas. Apartamento edita área privativa, dormitórios, suítes, banheiros, vagas, andar e nome do condomínio.
- `REQ-DAC-015`: Os adicionais são os do catálogo `amenities` já existente. A ficha grava o vínculo. Não há filtro por tipo.
- `REQ-DAC-016`: Trocar o tipo zera os números que não pertencem ao tipo novo. Endereço, patrimônio, descrição, fotos, valor e adicionais permanecem.
- `REQ-DAC-017`: Descrição é texto opcional. Não há geração por IA.
- `REQ-DAC-018`: A galeria aceita várias imagens JPEG, PNG ou WebP. A capa é a de menor `sort_order`. Dá para reordenar.
- `REQ-DAC-019`: Publicar responde 422 sem endereço completo ou sem ao menos uma foto. Com os dois, grava publicado. Descrição, valor, tipo e patrimônio não bloqueiam.
- `REQ-DAC-020`: Publicar não cria rota pública, de corretor nem de admin, e não chama serviço externo.
- `REQ-DAC-021`: Edição que esvazia a galeria ou quebra o endereço completo tira a ficha de publicado na mesma gravação.
- `REQ-DAC-022`: Voltar para rascunho é ação explícita e vale com a ficha ainda completa.
- `REQ-DAC-023`: Excluir remove a ficha, os vínculos de adicionais e os arquivos, em rascunho ou publicada. Depois do commit, o diretório vazio `dations/{id}` sai do disco. O mesmo vale ao apagar a última foto. No formulário, Excluir só aparece na edição, pede confirmação e volta para a lista.
- `REQ-DAC-024`: Outro tenant não lista, não lê e não altera a ficha.
- `REQ-DAC-025`: Corretor, visitante e admin da plataforma não têm tela nem rota de dação.

## Fora desta entrega

Filtro de adicionais por tipo. Portal Diadimoveis. Vínculo com unidade. Campo de origem. Situação inativa. Log de atividade. Descrição gerada por IA.
