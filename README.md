# Recepty

Rodinná webová aplikace na recepty (čeština). Next.js + SQLite + Auth.js, běží na vlastním VPS.

## Funkce

- Přihlášení (jen pozvaní uživatelé — admin je vytváří)
- Recepty s porcemi (¼–4×), jednotkami, štítky, oblíbenými, naposledy otevřenými
- Hledání podle názvu i surovin
- Nákupní seznam (`/nakup`) — sloučení surovin z receptů, odškrtávání (uloženo u účtu)
- Tisk receptu
- Import JSON (ChatGPT prompt v UI) a export/záloha JSON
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

### 1. Soubory a Node

```bash
git clone <repo> /var/www/recepty
cd /var/www/recepty
cp .env.example .env   # uprav hodnoty
corepack enable
pnpm install --frozen-lockfile
pnpm exec prisma migrate deploy
pnpm db:seed
pnpm build
```

Trvale ukládej:

- `data/` (SQLite)
- `uploads/` (fotky)

### 2. systemd

`/etc/systemd/system/recepty.service`:

```ini
[Unit]
Description=Recepty
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/recepty
EnvironmentFile=/var/www/recepty/.env
ExecStart=/usr/bin/pnpm start
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now recepty
```

### 3. nginx (TLS přes certbot)

```nginx
server {
  server_name recepty.example.com;
  client_max_body_size 12m;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

### Docker (volitelné)

```dockerfile
FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm exec prisma generate && pnpm build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm db:seed && pnpm start"]
```

Volume mount: `./data:/app/data` a `./uploads:/app/uploads`.

## Zálohy

1. Zkopíruj `data/dev.db` (nebo aktuální SQLite soubor)
2. Zkopíruj složku `uploads/`
3. Volitelně stáhni JSON přes tlačítko **Záloha JSON** v aplikaci (bez fotek)

## Skripty

- `pnpm dev` — vývoj
- `pnpm build` / `pnpm start` — produkce
- `pnpm db:seed` — vytvoř/aktualizuj admina z env
- `pnpm db:migrate` — `prisma migrate deploy`
