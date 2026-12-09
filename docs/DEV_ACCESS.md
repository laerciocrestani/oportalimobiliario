# Dev access — portais e credenciais

Checklist manual para desenvolvimento e smoke tests.  
Dados resumidos em [`.specs/codebase/SEEDS.md`](../.specs/codebase/SEEDS.md).

## Hosts (`/etc/hosts`)

Chrome resolve `*.localhost` automaticamente. Em outros browsers:

```
127.0.0.1 construtora.localhost corretor.localhost admin.localhost www.localhost api.localhost
```

## URLs

| Portal | URL |
|--------|-----|
| Construtora | http://construtora.localhost:5173 |
| Corretor | http://corretor.localhost:5173 |
| Admin SaaS | http://admin.localhost:5173 |
| Público | http://www.localhost:5173 |
| API | http://api.localhost:8011 |

## Webhook ZapSign (túnel local)

O backend precisa estar no ar (`docker compose up -d`). Em outro terminal, no host:

```bash
./scripts/start-zapsign-tunnel.sh
```

Isso sobe o túnel `opim-dev`. A ZapSign chama `https://hooks-dev.oportalimobiliario.com.br/api/webhooks/zapsign`. Pare com `Ctrl+C`.

## Popular banco

```bash
docker compose exec backend php artisan migrate
docker compose exec backend php artisan db:seed
```

**Senha de todos os usuários demo:** `password`

> Evitar `migrate:fresh` sem pedido explícito — apaga dados locais.

## Credenciais rápidas

| Email | Role | Portal |
|-------|------|--------|
| `construtora@alpha.demo` | builder (todas permissões) | construtora |
| `comercial@alpha.demo` | builder (view + convites) | construtora |
| `supervisor@alpha.demo` | builder (status + reservas + testemunha) | construtora |
| `construtora@beta.demo` | builder (tenant beta) | construtora |
| `corretor@demo.com` | broker | corretor |
| `admin@oportalimobiliario.com.br` | admin | admin |

## Checklist manual

1. **Construtora** — http://construtora.localhost:5173/login → `construtora@alpha.demo` → `/buildings` lista empreendimentos.
2. **Corretor** — http://corretor.localhost:5173/login → `corretor@demo.com` → `/buildings` mostra unidades com acesso.
3. **Cross-portal** — `corretor@demo.com` em `construtora.localhost` → erro de role (ProfileGuard).
4. **Isolamento tenant** — login beta não vê buildings da alpha.
5. **Admin** — http://admin.localhost:5173/login → `admin@oportalimobiliario.com.br` → tenants, **INCC-M** (`/incc`, competências fev–jul/2026) e **Adicionais** (`/amenities`).
6. **Impersonate** — admin escolhe usuário da equipe → redireciona para `/auth/impersonate` na construtora.
7. **Público** — http://www.localhost:5173/ → listagem sem login (apenas `published=true`). **Residencial Bosque** mostra preço INCC-M calculado (não o bruto).
8. **Reservas** — corretor cria reserva em unidade disponível → aparece em `/reservations` nos dois portais.
9. **Contratos** — `construtora@alpha.demo` → menu **Contratos** (`/contracts`) cadastra modelos; na reserva com dados enviados, **Emitir contrato** gera o PDF. Corretor vê/baixa no andamento.
10. **Wizard** — construtora → `/buildings` rascunhos com **Continuar cadastro**; `/buildings/new` abre o wizard de 3 steps. Bosque já está concluído (não deve oferecer continuar).

## Login via API (debug)

```bash
curl -s -X POST http://api.localhost:8011/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"construtora@alpha.demo","password":"password"}'
```

## Testes automatizados

```bash
docker compose exec backend php artisan test --compact
docker compose exec frontend pnpm test
```

Testes usam SQLite em memória — não dependem destes seeds.

## E2E (Playwright) em container

Roda o mesmo fluxo do job Playwright do CI (PHP 8.4 + Node 22 + pnpm 9.15.4 + Chromium), sem instalar nada no host e sem tocar nos containers de dev:

```bash
docker compose --profile e2e run --rm e2e
```

- O serviço `e2e` fica atrás do profile `e2e`, então `docker compose up` não o sobe. Não publica portas e usa rede própria (`opim_e2e_network`).
- O código é montado somente leitura e copiado para o volume `opim_e2e_work`, que guarda `node_modules` e `vendor` do Linux. Os volumes `opim_e2e_*` ficam entre as execuções, então só a primeira roda o download completo.
- Traces e screenshots de falha vão para `e2e/test-results/`. Use `E2E_OUT=/algum/caminho` para mudar o destino.
- Para testar outro checkout sem escrever nele: `E2E_SRC=/caminho/do/repo docker compose --profile e2e run --rm e2e`.
- Argumentos extras vão para o Playwright, por exemplo `... run --rm e2e tests/reservation.spec.ts`.
- Depois de mudar o `@playwright/test` no `e2e/package.json`, atualize a tag em `docker/e2e/Dockerfile` e rode `docker compose --profile e2e build e2e`.
