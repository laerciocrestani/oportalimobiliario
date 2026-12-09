---
feature: dations
status: approved
source: .specs/features/dations/spec.md
---

# Design — Dações da construtora

Fonte: `docs/discovery/resumo-dacoes.md` (confirmado em 2026-12-08) e `.specs/features/dations/spec.md`.

## Architecture Overview

Dação é um agregado novo do tenant. Não é empreendimento, não é unidade e não entra no site. A construtora fala com `/api/builder/dations`. A regra de publicar mora num serviço só. O CEP e o catálogo de adicionais já existem e são só lidos.

```mermaid
graph TD
    spa["SPA construtora /dations"] --> api["API /api/builder/dations"]
    api --> policy["DationPolicy dations.manage + tenant"]
    policy --> service["DationService"]
    service --> dations["dations"]
    service --> pivot["dation_amenity"]
    service --> media["dation_media + disco"]
    pivot --> amenities["amenities"]
    spa --> cep["GET /api/builder/cep/{cep}"]
    spa --> amenityList["GET /api/builder/amenities"]
```

Não há rota em `/api/public`, `/api/broker` nem `/api/admin`.

```mermaid
sequenceDiagram
    participant U as Construtora
    participant API as DationService
    U->>API: PATCH ficha publicada
    API->>API: grava campos e zera números do tipo antigo
    alt endereço incompleto ou galeria vazia
        API->>API: published = false
    end
    API-->>U: ficha com status draft ou published
```

## Decisões

| ID | Decisão | Por quê | Alternativa rejeitada |
|----|---------|---------|------------------------|
| D-01 | Model `Dation`, tabela `dations`, UI "Dações" | O glossário traduz o conceito do produto. A ficha também cobre compra direta, mas o módulo se chama Dações | `UsedProperty`: nome fiel ao dado, estranho no menu e na permissão |
| D-02 | Agregado separado de `buildings` | Endereço parecido não torna o ciclo igual. Unidade tem INCC, torre e reserva | Reusar `Building` com uma forma nova: arrasta publicação no site e preço INCC |
| D-03 | Sem `wizard_step` | As abas são livres e o rascunho é a própria ficha | Copiar o wizard do empreendimento, que trava a etapa seguinte |
| D-04 | Números em colunas da `dations`; adicionais no pivot `dation_amenity` | Área e dormitórios já são colunas na unidade. O catálogo de adicionais já existe e não pode ganhar nome duplicado | JSON de características: validação e troca de tipo ficam opacas. Tabelas `dation_houses` / `dation_lands`: três fichas para um formulário |
| D-05 | Catálogo de adicionais sem coluna de tipo | O filtro por tipo ficou para outra entrega. O catálogo atual tem dez itens de sim/não | Alterar `amenities` agora para marcar terreno, casa e apartamento |
| D-06 | `dation_media` própria, `sort_order`, capa = menor ordem | `building_media` tem categoria, planta e flag de publicação no site | Reusar `building_media` com `building_id` nulo |
| D-07 | `published` boolean. Publicar e voltar para rascunho são rotas próprias. O PATCH não aceita `published` | A trava de endereço e foto fica num lugar só. O PATCH que quebra a regra despublica | Status livre no corpo do PATCH, como o select do empreendimento |
| D-08 | Primeiro Salvar faz `POST` e troca a URL para `/dations/:id` | A galeria precisa do id. Criar a ficha ao abrir a tela deixa rascunho vazio na lista | `POST` vazio ao entrar em "Nova dação" |
| D-09 | CEP e lista de adicionais reusam as rotas atuais | Já têm timeout, teste e catálogo fechado | Endpoint novo de CEP ou cópia dos adicionais dentro de dação |
| D-10 | CPF só no `GET` de detalhe, gravado em dígitos | A lista circula mais. O log de atividade não recebe evento de dação nesta entrega | CPF em toda resposta de lista |
| D-11 | Lista paginada como a atividade da construtora | `GET /api/builder/dations` devolve o paginator do Laravel: `data`, `current_page`, `last_page`, `per_page` e `total`. O padrão é 15. `per_page` aceita de 1 a 100. `q` e a ordem `updated_at` desc, `id` desc continuam. A tela usa Anterior / Página / Próxima | Devolver o tenant inteiro, como a lista de empreendimentos ainda faz |
| D-12 | Rótulo sem tipo usa "Imóvel" | Publicar não exige tipo. O rótulo ainda precisa de frase | Exigir tipo para publicar, além do que a descoberta fechou |

## Code Reuse Analysis

| Peça | Onde | Uso |
|------|------|-----|
| `BelongsToTenant`, `HasUuids` | `Building` | A ficha nasce no tenant e usa UUID |
| `BuilderPermissions` | `backend/app/Support/BuilderPermissions.php` | Nova constante `dations.manage`, label "Gerir dações", entra em `all()` e `labels()` |
| `GET /api/builder/cep/{cep}` | `CepController` | A aba Geral consulta e preenche logradouro, bairro, cidade e UF |
| `GET /api/builder/amenities` | `Builder/AmenityController` | A aba Características lista o catálogo ativo |
| `building_amenity` | pivot existente | O mesmo desenho, com `dation_id` |
| Disco e MIME de `BuildingMediaController` | JPEG, PNG, WebP | Mesmas extensões e o mesmo disco. Sem PDF |
| `BuilderDashboardShell` | filtro por permissão | Item "Dações" só com `dations.manage` |
| `FormWizardChrome` / `BuildingWizard` | abas no rodapé | O formulário copia o chrome: conteúdo rolável e abas na borda de baixo. As abas não usam `maxReachable` |
| `AuthorizesBuilderTenant` | policies builder | `DationPolicy` confere tenant e `dations.manage` |

`CONCERNS.md` pede teste de isolamento por tenant em feature de domínio. A suíte de dação cobre tenant cruzado em lista, detalhe, PATCH, mídia, publicar e excluir.

## Components

### Dation

- **Purpose**: Ficha do imóvel usado de um tenant.
- **Location**: `backend/app/Models/Dation.php`
- **Interfaces**: `listLabel(): string`, `addressIsComplete(): bool`, `amenities()`, `media()`, `coverMedia()`
- **Dependencies**: `BelongsToTenant`, enums de tipo, ocupação, ônus e topografia
- **Reuses**: colunas de endereço com os mesmos nomes de `buildings`

### DationService

- **Purpose**: Grava a ficha, zera números fora do tipo e aplica a regra de publicação.
- **Location**: `backend/app/Services/DationService.php`
- **Interfaces**:
  - `create(User, array): Dation`
  - `update(Dation, array): Dation`
  - `publish(Dation): Dation`
  - `unpublish(Dation): Dation`
  - `delete(Dation): void`
- **Dependencies**: pivot de adicionais, contagem de mídia
- **Reuses**: transação do Laravel. `publish` lança `ValidationException` 422 quando o endereço está incompleto ou a galeria está vazia. `update` de ficha publicada com a regra quebrada grava `published = false` e `published_at = null`. `delete` apaga os arquivos e, depois do commit, o diretório vazio `dations/{id}`

### DationMediaController

- **Purpose**: Inclui, reordena, remove e entrega o arquivo.
- **Location**: `backend/app/Http/Controllers/Api/Builder/DationMediaController.php`
- **Interfaces**:
  - `POST /api/builder/dations/{dation}/media`
  - `PATCH /api/builder/dations/{dation}/media/order` com a lista de ids na ordem da capa para o fim
  - `DELETE /api/builder/dations/{dation}/media/{media}`
  - `GET /api/builder/dations/{dation}/media/{media}/file`
- **Dependencies**: `DationPolicy`, disco
- **Reuses**: validação de MIME do upload de imagem do empreendimento. Remover a última foto de uma ficha publicada despublica na mesma transação. Se essa foto era a última, o diretório vazio sai do disco depois do commit

### DationController

- **Purpose**: Lista, detalhe, criação, edição, publicar, despublicar e excluir.
- **Location**: `backend/app/Http/Controllers/Api/Builder/DationController.php`
- **Interfaces**:
  - `GET /api/builder/dations?q=&page=&per_page=` paginado, 15 por página
  - `POST /api/builder/dations`
  - `GET /api/builder/dations/{dation}`
  - `PATCH /api/builder/dations/{dation}`
  - `POST /api/builder/dations/{dation}/publish`
  - `POST /api/builder/dations/{dation}/unpublish`
  - `DELETE /api/builder/dations/{dation}`
- **Dependencies**: `DationService`, `DationPolicy`
- **Reuses**: middleware `builder` + `tenant.from.user` + `tenant.ensure`

### DationForm

- **Purpose**: O mesmo formulário para criar e editar, com abas no rodapé.
- **Location**: `frontend/src/apps/builder/components/dation-form/`
- **Interfaces**: `Provider`, `Frame`, `Footer`, `GeneralTab`, `FeaturesTab`, `DescriptionTab`, `PhotosTab`
- **Dependencies**: `builderApi`, permissão já garantida pela rota
- **Reuses**: consulta de CEP e de adicionais. O rodapé tem Salvar, Publicar ou Voltar para rascunho, e Excluir na edição. Publicar fica desabilitado até o cliente ver endereço completo e uma foto. O servidor continua sendo a trava

### DationsPage

- **Purpose**: Lista com busca, rótulo, tipo, valor e status.
- **Location**: `frontend/src/apps/builder/DationsPage.tsx`
- **Interfaces**: busca `q`, paginação Anterior/Próxima, abrir ficha, excluir com confirmação
- **Dependencies**: `GET /api/builder/dations`
- **Reuses**: `BuilderDashboardShell`

## Data Models

### dations

UUID, `tenant_id`, timestamps.

| Coluna | Regra |
|--------|--------|
| `kind` | `land` \| `house` \| `apartment`, nulo no rascunho |
| `price_brl` | `decimal(14,2)` nulo, `>= 0` |
| `zip`, `street`, `number`, `complement`, `neighborhood`, `city`, `state` | mesmos papéis do empreendimento. `state` com 2 letras |
| `occupancy` | `vacant` \| `occupied` \| `rented`, nulo |
| `encumbrance` | `clear` \| `encumbered`, nulo |
| `encumbrance_notes` | texto, só junto de `encumbered` |
| `registry_number` | matrícula, texto nulo |
| `previous_owner_name` | texto nulo |
| `previous_owner_cpf` | 11 dígitos, nulo |
| `land_area_m2` | terreno e casa |
| `built_area_m2` | casa |
| `private_area_m2` | apartamento |
| `topography` | `flat` \| `uphill` \| `downhill`, terreno |
| `walled` | boolean nulo, terreno |
| `bedrooms`, `suites`, `bathrooms`, `parking_spaces` | inteiros `>= 0`, casa e apartamento |
| `floor_number` | inteiro `>= 0`, apartamento |
| `condominium_name` | texto, apartamento |
| `description` | texto nulo |
| `published` | boolean, default false |
| `published_at` | timestamp nulo |

Índice `(tenant_id, updated_at)` e `(tenant_id, published)`.

Troca de `kind` zera o que a tabela abaixo não marca.

| Campo | land | house | apartment |
|-------|------|-------|-----------|
| `land_area_m2` | sim | sim | |
| `topography`, `walled` | sim | | |
| `built_area_m2` | | sim | |
| `private_area_m2` | | | sim |
| `bedrooms`, `suites`, `bathrooms`, `parking_spaces` | | sim | sim |
| `floor_number`, `condominium_name` | | | sim |

`kind` nulo zera todos esses números.

### dation_amenity

`dation_id` UUID, `amenity_id`. Chave primária composta. `cascadeOnDelete` na dação. O sync substitui o conjunto. Adicional inativo já vinculado continua no detalhe. A lista para marcar usa o endpoint atual, que já devolve os ativos.

### dation_media

`id` bigint, como `building_media`. `dation_id` UUID com `cascadeOnDelete`. `path`, `original_name`, `mime_type`, `size_bytes`, `sort_order`. Sem `category` e sem `published` próprio. A capa é o menor `sort_order`. Arquivo no mesmo disco das fotos de empreendimento, em `dations/{id}/`.

### API

Lista, um item por ficha:

```json
{
  "id": "uuid",
  "label": "Casa no bairro Santo Antão em Bento Gonçalves",
  "kind": "house",
  "price_brl": "200000.00",
  "status": "draft",
  "city": "Bento Gonçalves",
  "neighborhood": "Santo Antão",
  "updated_at": "2026-12-08T21:00:00Z"
}
```

Detalhe soma endereço, patrimônio, números, `description`, `amenity_ids`, `published_at` e a galeria. `previous_owner_cpf` só aqui. `status` é `draft` ou `published`, derivado de `published`.

`POST` e `PATCH` aceitam qualquer subconjunto. Não aceitam `published` nem `published_at`.

## Error Handling Strategy

| Situação | Resposta | Quem vê |
|----------|----------|---------|
| Sem token | 401 | Volta ao login |
| Sem `dations.manage` ou outro tenant | 403 | Menu oculto. URL direta mostra sem permissão |
| Publicar sem endereço completo ou sem foto | 422 com os campos que faltam | O botão explica o motivo |
| CPF, tipo, área ou MIME inválidos | 422 | Erro no campo |
| Ônus `clear` com texto, ou `encumbered` sem texto | 422 | Texto da dívida só existe quando há dívida |
| CEP inexistente | o endpoint atual já responde vazio | A pessoa preenche o endereço |
| Arquivo que não é imagem | 422 | A galeria recusa |
| Excluir | 204 | Some da lista depois da confirmação |

## Ordem sugerida

1. Migration, enums, model, factory, permissão e seeder do usuário principal.
2. Policy, serviço, CRUD, publicar e despublicar, com Pest de tenant, 403, 422 e da regra da foto.
3. Mídia e despublicar ao apagar a última foto.
4. OpenAPI, glossário e `PERMISSIONS.md`.
5. Lista e formulário no portal da construtora, com Vitest da aba, do botão Publicar e do menu.

As tarefas formais esperam a aprovação deste desenho.
