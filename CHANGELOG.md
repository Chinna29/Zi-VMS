# Changelog

All notable changes to Zi VMS are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Dates are in IST.

## [Unreleased]

### Added
- Admin/HR can delete a register entry — for duplicate check-ins logged by
  mistake at the kiosk. A trash button on each row of the visitor and employee
  registers (and a "Delete Entry" action in the details dialog) opens a
  confirmation naming the entry before removing it. Kiosk (VISITOR-role)
  sessions do not see the action and `DELETE /api/visitors/[id]` rejects them.
  Deleting also erases the entry's photo, signature and govt ID, and returns
  any ID card it held to the pool. Serial numbers are not resequenced:
  deleting the newest entry frees its number for the next check-in, deleting
  an older one leaves a gap in that day's sequence.

### Fixed
- Serial numbers now run separately per register: the first visitor of the
  day is Visitor #1 even if employee entries were recorded earlier (and vice
  versa). Previously both registers shared one daily sequence, so an employee
  taking #1 pushed the first visitor to #2. The DB constraint is now
  `(visitDate, visitorType, serialNo)`; applied automatically by
  `prisma db push` on deploy. Entries recorded before the fix keep their old
  shared numbering.

## 2026-08-10

### Fixed
- Check-in / checkout times now always display in IST (`Asia/Kolkata`)
  regardless of the server or browser timezone. Previously the server-rendered
  registers formatted timestamps in the app container's local timezone (UTC in
  Docker), showing times 5 h 30 m behind IST.
  - Added an explicit `timeZone` to every timestamp formatter: visitor &
    employee registers, server-room dashboard, server-room kiosk, visitor
    details dialog, register exports (PDF/Excel), PDF footer timestamp, and
    the settings "Account Created" date.
  - Display timezone follows the existing `APP_TIMEZONE` setting (default
    `Asia/Kolkata`).
  - Set `TZ: Asia/Kolkata` on the `app` container in `docker-compose.yml` so
    the Node process itself also runs in IST.

### Added
- This changelog.

## 2026-08-06

### Changed
- Recombined the visitor/employee register into a single page; dedicated
  server-room kiosk login.
- Kiosk UX: consent popup shown on page open; on-screen keyboard no longer
  dismisses unexpectedly.

### Added
- Server room access module (request → IT-Support approval → entry/checkout
  log) with split visitor/employee registers.

## 2026-07-23

### Fixed
- Docker build: generate the Prisma schema before `npm ci`; provide a
  build-time `DATABASE_URL`.

### Added
- Local development `.env`.

## 2026-07-22

### Added
- Employee directory: verified employee check-in against the HR list
  (imported from the `Userlist` spreadsheet, upserted by `Emp_ID`).

### Changed
- Seed login domains changed to `@tsqa.vms`.

## 2026-07-21

### Added
- Initial release of Zi VMS — standalone Visitor Management System
  (visitor register, kiosk check-in with photo/signature capture, HR
  dashboard, exports).
- Local-server deployment kit: Docker stack (Postgres, app, Caddy HTTPS,
  cron), overstay alert (4:00 AM IST), 90-day purge (2:30 AM IST), backups.
