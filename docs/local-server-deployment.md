# Zi VMS — Local Server Deployment Guide

Runs the entire VMS on an office machine: the app, a local PostgreSQL (no
third-party database), HTTPS, scheduled jobs, and backups. Everything ships in
this repo — the server only needs Docker.

## What you need

- A machine that stays on during office hours (Windows 10/11, macOS, or any
  Linux — Ubuntu Server recommended). 4 GB RAM is plenty.
- A **fixed LAN IP** for it (set a DHCP reservation in your router).
- Docker: install **Docker Desktop** (Windows/macOS) or
  `curl -fsSL https://get.docker.com | sh` (Linux).

## Why HTTPS matters (read this first)

Browsers only allow **camera access on HTTPS** (or localhost). Plain
`http://192.168.x.x` will show "Camera requires a secure connection" and photo /
govt-ID capture will not work on kiosk tablets. The bundled Caddy proxy solves
this with a locally-generated certificate authority — you install its root
certificate once on each kiosk device.

## Step-by-step

### 1. Get the code onto the server

```bash
git clone https://github.com/Chinna29/Zi-VMS.git
cd Zi-VMS
```

### 2. Configure

```bash
cp .env.production.example .env
```

Edit `.env`:
- `POSTGRES_PASSWORD` — any strong password (used only inside the stack)
- `NEXTAUTH_SECRET` — run `openssl rand -base64 32`
- `CRON_SECRET` — run `openssl rand -hex 32`
- `VMS_URL` — `https://vms.local` (or your chosen hostname)
- `SMTP_*` — your email account for overstay alerts (optional)

### 3. Pick the hostname

The default is `vms.local`. Point it at the server's IP either:
- **Router DNS** (best): add a DNS entry `vms.local → 192.168.x.x` so every
  device resolves it automatically, or
- **Per-device hosts file**: add `192.168.x.x  vms.local` on each kiosk/PC.

If you use a different name, change it in `Caddyfile` and in `VMS_URL`.

### 4. Start the stack

```bash
docker compose up -d --build      # first run takes a few minutes
docker compose exec app npx tsx prisma/seed.ts   # creates the two logins
docker compose exec app npx tsx scripts/import-employees.ts Userlis-Final.xlsx   # employee directory
```

The employee import upserts by `Emp_ID` — rerun it (after `docker compose up -d --build`
with the updated Excel/CSV file) whenever staff join or change details.

Seed logins (change both passwords right away in Settings → Security):
- `admin@zivms.com` / `Password123!` — administrator
- `frontdesk@zivms.com` / `Password123!` — kiosk (VISITOR role)

### 5. Trusting the certificate on kiosk devices

Export Caddy's root CA from the server:

```bash
docker compose exec caddy cat /data/caddy/pki/authorities/local/root.crt > vms-root.crt
```

Install `vms-root.crt` on each device that will open the VMS:
- **Android tablet**: Settings → Security → More → Install from storage →
  CA certificate (transfer the file first).
- **iPad/iPhone**: AirDrop/email the file → Settings → Profile Downloaded →
  Install; then Settings → General → About → Certificate Trust Settings →
  enable full trust.
- **Windows PC**: double-click → Install Certificate → Local Machine →
  "Trusted Root Certification Authorities".
- **macOS**: double-click → Keychain Access → set to "Always Trust".

Then open `https://vms.local` — the padlock should be clean and the camera
prompt should appear on the check-in page.

### 6. Verify

- Log in as admin → land on the Visitor register.
- New Entry → type a name → consent popup → camera capture works (HTTPS OK).
- Settings → Organization: set pools / logo / brand color.
- Crons: `docker compose logs cron` — the overstay alert fires 4:00 AM IST,
  the 90-day purge 2:30 AM IST (container runs in Asia/Kolkata time).

### 7. Backups

Nightly database dump to a folder (keeps 30 days):

```bash
# Linux/macOS host crontab (crontab -e):
15 1 * * * /path/to/Zi-VMS/scripts/backup.sh /path/to/backups
```

On Windows, schedule `scripts/backup.sh` via Task Scheduler with Git Bash, or
run the same `docker compose exec -T db pg_dump ...` command in a .bat file.
Copy the backup folder to a second machine or drive periodically.

### Updates

```bash
git pull
docker compose up -d --build   # rebuilds the app; database is untouched
```

### Useful commands

| Command | Purpose |
|---|---|
| `docker compose ps` | stack status |
| `docker compose logs -f app` | app logs |
| `docker compose restart app` | restart just the app |
| `docker compose down` | stop everything (data persists in volumes) |
| `docker compose exec db psql -U vms vms` | SQL console |

## Running without Docker (fallback)

If Docker is not an option: install Node.js 20+, PostgreSQL 16, then
`npm ci && npx prisma db push && npx tsx prisma/seed.ts && npm run build`,
run `npm start` under pm2 (`pm2 start npm --name vms -- start`), put any
HTTPS-terminating proxy in front (Caddy or nginx with mkcert certificates),
and schedule the two cron URLs with the OS scheduler. The Docker path is
strongly recommended — it is the same stack with far fewer moving parts.
