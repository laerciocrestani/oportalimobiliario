# CD — Oportalimobiliário

Três pipelines no GitHub Actions, só em `main` (ou `workflow_dispatch`):

| Workflow | Paths | Destino |
|----------|-------|---------|
| [CD Backend](../.github/workflows/cd-backend.yml) | `backend/**`, `docker/prod/**`, compose e scripts de deploy | VPS Oracle `127.0.0.1:8096` via SSH |
| [CD Frontend](../.github/workflows/cd-frontend.yml) | `frontend/**` | Cloudflare Pages `opim-spa` |
| [CD Public](../.github/workflows/cd-public.yml) | `sites/**` | Cloudflare Pages `opim-sites` |

A suíte [Qualidade](../.github/workflows/quality.yml) continua independente (Pest / Vitest / Playwright).

## Secrets (GitHub → Settings → Secrets and variables → Actions)

Environment `production` (os workflows já apontam para ele):

| Secret | Uso |
|--------|-----|
| `OPIM_SSH_HOST` | `137.131.248.82` |
| `OPIM_SSH_USER` | `ubuntu` |
| `OPIM_SSH_KEY` | chave privada cujo público está em `~/.ssh/authorized_keys` na VPS |
| `CLOUDFLARE_API_TOKEN` | token com **Cloudflare Pages — Edit** (e Account se precisar) |
| `CLOUDFLARE_ACCOUNT_ID` | conta do token (hoje `Pidia@pidia.com.br` → `b5fa7f93c73b39ce5af57966974b154f`) |

## Variables (mesmo environment)

| Variable | Valor |
|----------|-------|
| `VITE_API_URL` | `https://api.oportalimobiliario.com.br/api` |
| `PUBLIC_API_BASE_URL` | `https://api.oportalimobiliario.com.br/api` |
| `PUBLIC_SITE_URL` | `https://diadimoveis.com.br` |

## Bootstrap da VPS (uma vez)

1. Deploy key **read-only** no repo GitHub; privada em `/home/ubuntu/.ssh/opim_deploy` (modo `600`).
2. Chave de CD do GitHub Actions com público em `authorized_keys` do `ubuntu`.
3. Na VPS:

```bash
# com a deploy key já no lugar
bash /caminho/local/scripts/bootstrap-opim-vps.sh
# ou, depois do primeiro clone manual:
ssh oracle 'OPIM_HOME=/home/ubuntu/opim bash /home/ubuntu/opim/repo/scripts/bootstrap-opim-vps.sh'
```

4. Preencher `/home/ubuntu/opim/.env` (modo `600`) a partir de `.env.production.example`.
5. Bloco no Caddy para `api.oportalimobiliario.com.br` → `127.0.0.1:8096`.
6. DNS laranja na Cloudflare para `api`, e CNAMEs dos portais/`diadimoveis` nos projetos Pages.

## Domínios Pages

- `opim-spa`: `construtora` / `corretor` / `admin`.oportalimobiliario.com.br  
- `opim-sites`: `diadimoveis.com.br` e `www.diadimoveis.com.br`

CNAME de cada hostname → `opim-spa.pages.dev` ou `opim-sites.pages.dev` (proxied).
