# Zi VMS — Visitor Management System

Standalone visitor management app extracted from the Zi HR Portal: kiosk
check-in with consent, photo / govt ID / signature capture, physical ID card
pools, overstay alerts, 90-day retention purge, and PDF/Excel register export.

## Quick start

```bash
npm install
# configure .env (DATABASE_URL, DIRECT_URL, NEXTAUTH_SECRET, SMTP_*, CRON_SECRET)
npx prisma db push
npx tsx prisma/seed.ts   # admin@zivms.com / frontdesk@zivms.com (Password123!)
npm run dev
```

- Admin/HR sign in and land on the register (`/visitors`).
- The `frontdesk` account (role VISITOR) is the kiosk login: visitor pages
  only, masked phone numbers, 2-minute detail window.
- Full module documentation: `docs/visitor-module.md`.

## Deployment notes

- HTTPS is required for camera capture (webcam / govt ID).
- `vercel.json` schedules two crons (production deployments only):
  overstay alerts at 4:00 AM IST and the 90-day retention purge.
- Set `CRON_SECRET` so the cron endpoints are authorized.
