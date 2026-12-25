# Recepty

Webová aplikace na recepty (čeština). Next.js + SQLite + Auth.js, běží na vlastním VPS.

## Funkce

- Veřejné prohlížení receptů; přidávání/úpravy po přihlášení (účty zakládá admin)
- Recepty s porcemi (¼–4×), jednotkami, obecnými štítky, složkami, oblíbenými, naposledy otevřenými
- Obecné štítky spravuje jen admin; uživatelé je přiřazují, nové nezakládají
- Společné složky s ikonou: kdokoli přihlášený je vytvoří i upraví, všichni je vidí; mazat může editor nebo admin. Na hlavní stránce jen náhled několika složek.
- Hledání podle názvu, surovin i složek
- Tisk receptu
- Import JSON (ChatGPT prompt v UI) a export/záloha ZIP (recepty + fotky); admin může importovat celou zálohu (párování podle id, u starých záloh doplnění id)
- Volitelná fotka (max 10 MB → WebP)
- Offline čtení dříve otevřených receptů (PWA + IndexedDB)
- Změna vlastního hesla (`/ucet`)

## Lokální vývoj

```bash
cp .env.example .env
pnpm install
pnpm exec prisma migrate deploy
pnpm db:seed
pnpm dev
```

Výchozí admin (z `.env`):

- uživatelské jméno: `admin`
- heslo: `admin123`

## Proměnné prostředí

| Proměnná | Popis |
|----------|--------|
| `DATABASE_URL` | SQLite, např. `file:../data/dev.db` (relativní k `prisma/`; URL je v `prisma.config.ts`) |
| `AUTH_SECRET` | tajný klíč session (dlouhý náhodný řetězec) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | seed prvního admina |
| `UPLOAD_DIR` | složka fotek (výchozí `uploads`) |
| `NEXTAUTH_URL` | veřejná URL aplikace |

## Nasazení na VPS

Architektura: uživatel `deploy`, app v `/var/www/apps/recipes`, env v `/var/www/envs/recipes.env`, deploy skript `/usr/local/bin/deploy/recipes.sh`, PM2 přes `ecosystem.config.cjs`, reverse proxy nginx + Certbot.

| App | Port | Domain |
|-----|------|--------|
| recipes | 3003 | recipes.krouskystepan.com |

Trvale ukládej na disku (nesmí smazat deploy):

- `data/` (SQLite)
- `uploads/` (fotky)

Autodeploy: push na `main` → GitHub Actions SSH jako `deploy` → `/usr/local/bin/deploy/recipes.sh`.

Secrets v GitHub (`Settings → Secrets → Actions`, environment `production`):

- `SSH_HOST` — `46.202.155.29`
- `SSH_PRIVATE_KEY` — privátní klíč s přístupem jako `deploy`

### nginx (před Certbotem)

```nginx
server {
  listen 80;
  listen [::]:80;
  server_name recipes.krouskystepan.com;
  client_max_body_size 50m;

  location / {
    proxy_pass http://127.0.0.1:3003;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
```

```bash
sudo certbot --nginx -d recipes.krouskystepan.com
```

## Zálohy

1. Zkopíruj `data/dev.db` (nebo aktuální SQLite soubor)
2. Zkopíruj složku `uploads/`
3. Volitelně stáhni ZIP přes tlačítko **Záloha ZIP** (obsahuje `recipes.json` + `photos/`)
4. Obnovení ze zálohy: admin → **Import zálohy** (ZIP včetně fotek; párování podle `id`, u starých záloh bez `id` podle názvu)

## Skripty

- `pnpm dev` — vývoj
- `pnpm build` / `pnpm start` — produkce
- `pnpm db:seed` — vytvoř/aktualizuj admina z env
- `pnpm db:migrate` — `prisma migrate deploy`
