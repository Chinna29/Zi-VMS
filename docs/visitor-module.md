# Visitor Management System (VMS) — Module Documentation

The VMS is the digital visitor register of the Zi HR Portal: front-desk check-in on a
kiosk tablet, physical ID card tracking, overstay alerting, and an auditable register
with PDF/Excel export. This document covers the module end to end and doubles as the
**extraction map** for deploying the VMS as a standalone app.

---

## 1. Features at a glance

| Area | Capability |
|---|---|
| Check-in | Visitor and Employee (forgot-card) entries with per-day serial numbers |
| Consent | Mandatory data-storage policy popup before a visitor can register |
| Captures | Webcam photo, govt ID (rear camera) and signature — all mandatory |
| ID cards | Two physical card pools (Visitor ID / Temp ID), random auto-assignment, return-on-checkout |
| Devices | Electronic-device declaration (red/green toggle) with mandatory item list |
| Register | Separate Visitors / Employees tabs, date + search filters, per-type columns |
| Export | Admin/HR download of the filtered register as PDF or Excel |
| Alerts | Daily 4 AM IST email + in-app notification for entries never checked out |
| Privacy | Kiosk sessions: masked phone numbers, 2-minute detail-view window, 90-day retention notice |
| Branding | Company-logo letterhead watermark, org brand color |
| Kiosk UX | Auto full-screen focus mode (sidebar hidden), first-tap browser fullscreen |

---

## 2. Roles and access

| Role | Access |
|---|---|
| `ADMIN` | Everything: register, check-in/out, exports, visitor-login management, all settings |
| `HR` | Register, check-in/out, exports, visitor-login management, visitor alert emails |
| `VISITOR` | Kiosk account for the front desk: register + check-in/out only, with privacy restrictions (below) |

- Middleware confines `VISITOR` sessions to the visitor section; their landing page is `/visitors`.
- Kiosk accounts are created/managed by Admin/HR at **Visitors → Visitor Logins** (they
  cannot change their own password; all other roles can, via Settings → Security).

### Kiosk privacy rules (`VISITOR` role only)
- **Phone masking** — only the last 4 digits are shown (`••••••3210`) in the table, the
  detail dialog, and all API responses.
- **2-minute view window** — an entry's detail view (eye icon) disappears 2 minutes
  after check-in (`KIOSK_VIEW_WINDOW_MS` in `src/lib/visitor-helpers.ts`).
  Admin/HR see everything at any time.
- No export button, no visitor-logins management.

---

## 3. User flows

### 3.1 Visitor check-in (`/visitors/new`)
1. Front desk (or the visitor at the kiosk) picks **Visitor** and starts typing the name.
2. **Consent popup** appears immediately: lists what is collected (name/phone/purpose,
   photo + govt ID, signature + devices), states security-only use and 90-day auto-deletion.
   *Accept* unlocks the flow; *Decline* clears the name and cancels.
3. A **Visitor ID card number** is auto-assigned from the pool (see §4) and shown as
   "Collect card N". A refresh control (locked for 20 s) fetches a different number if
   that physical card is missing.
4. Required fields: name, phone, **whom to meet**, purpose (dropdown: Meeting, Official,
   Personal, Interview, Service Technician, Other → free-text reason). Optional: email, address.
5. **Electronic devices**: red **No** / green **Yes** toggle; Yes requires listing the items.
6. **Mandatory captures**: webcam photo, govt ID photo (rear camera via
   `facingMode: "environment"`, falls back to any camera), signature pad.
   Enforced client-side and again in the API.
7. Submit → per-day serial number assigned; success toast shows the serial and card number.

### 3.2 Employee (forgot ID card) check-in
Same page, **Employees** toggle. The employee enters their number and clicks **Verify**
(`/api/employees/lookup`); on a match the name + designation are displayed read-only —
there is no name field and the kiosk never sees the full employee list. Unverified numbers
cannot proceed. A **Temp ID card** is auto-assigned from the separate Temp ID pool once
verified. Photo + signature mandatory; no govt ID, no consent popup (internal staff).
Recorded in the register only — never affects attendance. "Whom to meet" on the visitor
form is deliberately free text — the directory is never listed to visitors.

### 3.3 Checkout
From the register (quick **Out** button or the detail dialog). If the entry holds a card,
a **Return ID Card popup** gates the action: "Please return Visitor ID card N at the front
desk before checking out" → *Card returned — Check Out*. The card number returns to the
pool the moment checkout completes.

### 3.4 Register (`/visitors`)
- **Tabs**: *Visitors* (Phone / Purpose / To Meet columns) and *Employees* (Employee No /
  Temp ID / Remarks). Tab is kept in the URL (`?type=employee`) and preserved by filters.
- **Filters**: period (today / week / month / custom range / all) + search across name,
  phone, purpose, email, whom-to-meet and employee number.
- **Stats**: per-tab cards (Visitors Today, Currently In Premises / Temp ID Cards Out, Showing).
- **Export** (Admin/HR): *Download ▾ → PDF | Excel*. Rows are fetched **at click time**
  with the current URL filters, so the export always matches the table. PDF is a
  landscape-A4 register with repeated headers and page footers; Excel is a real `.xlsx`
  (SheetJS) with per-tab columns and auto-sized widths. Both are text-only (no images).

---

## 4. Physical ID card pools

- Two independent sets, both numbered `1..N`: **Visitor ID** (visitors) and **Temp ID**
  (employees). Pool sizes are admin-configurable (default 50, max 500) in
  **Settings → Organization → ID Card Pools**.
- A number is *in use* while its holder is checked in (`outTime = null`); it returns to
  the pool automatically at checkout. Availability is computed live — no separate table.
- Assignment: the form requests a random free number (`GET /api/visitors/next-id`) once
  the visitor is identified; the server **re-validates at check-in** and silently assigns
  another free number if the suggestion was taken meanwhile. Pool exhausted → the entry
  is still recorded, without a card.
- The refresh control excludes the currently-suggested number (for missing physical cards)
  and is throttled to once per 20 seconds.

---

## 5. Overstay alerts

An entry still checked in after **local midnight (IST)** is flagged (office hours are
10:00–22:00, so anyone "in" past midnight is a problem).

- **Trigger 1 — Vercel cron** (`vercel.json`): daily at `30 22 * * *` UTC = **4:00 AM IST**,
  calling `GET /api/visitors/notify-pending` with `Authorization: Bearer CRON_SECRET`.
  ⚠️ Vercel crons only run on **production** deployments.
- **Trigger 2 — session fallback**: the dashboard fires the same endpoint once per browser
  session (`MaternityNotifyTrigger` component), catching missed cron runs next morning.
- One summary alert per run: **email** to the admin-configured address list
  (Settings → Visitor Checkout Alerts, stored in `AppSetting.visitorAlertEmails`) and an
  **in-app message** to every active Admin/HR user. Each entry is alerted at most once
  (`overstayAlertAt`).

---

## 6. Admin configuration

| Setting | Where | AppSetting key |
|---|---|---|
| Visitor ID pool size | Settings → Organization | `visitorIdCardMax` |
| Temp ID pool size | Settings → Organization | `tempIdCardMax` |
| Company logo (watermark) | Settings → Organization | `companyLogo` (base64 data URL, ≤500 KB, auto-downscaled to 512 px) |
| Brand color (whole app) | Settings → Organization | `brandColor` |
| Overstay alert emails | Settings → Visitor Checkout Alerts | `visitorAlertEmails` |

The logo is served as a real image by `GET /api/company-logo` and rendered by
`CompanyWatermark` as a fixed, centered, ~5%-opacity letterhead tint on the entry and
register pages. Settings apply immediately (no redeploy) — they live in the database.

---

## 7. Data model (Prisma)

### `Visitor` — one row per register entry
| Field | Notes |
|---|---|
| `serialNo` + `visitDate` | Per-day serial per register (visitor/employee), resets at IST midnight; unique with `visitorType` |
| `visitorType` | `VISITOR` \| `EMPLOYEE` |
| `name, phone, email, address` | Visitor identity (phone masked for kiosk display) |
| `purpose` | Dropdown value or free text; remarks for employee entries |
| `whomToMeet` | Person/department being visited (visitors, required) |
| `employeeCode` | Employee entries: validated directory code |
| `idCardNo` | Physical card number issued from the pool |
| `tempCardNumber` | Legacy free-text card number (older entries only) |
| `hasDevices, devices` | Electronic device declaration |
| `inTime, outTime` | Check-in/out instants; `outTime = null` ⇒ in premises |
| `overstayAlertAt` | Set once the overstay alert fired (dedup) |
| `photoData, govtIdPhotoData, signatureData` | Base64 data-URL images, stored inline (~150–550 KB per complete entry) |
| `createdById` | User who recorded the entry |

The visitor "day" is anchored to `APP_TIMEZONE` (default `Asia/Kolkata`);
`visitDate` stores UTC-midnight of the local calendar day (`src/lib/visitor-helpers.ts`).

### Shared models the module uses
- `User` — auth + roles (`ADMIN`/`HR`/`VISITOR`); kiosk accounts are plain users with role `VISITOR`.
- `AppSetting` — key-value store for all §6 settings.
- `Message` — in-app overstay notifications (notification bell).
- `Employee` — directory backing employee-number verification (empId, name, full name,
  designation, department, gender, line manager). Imported from Excel/CSV:
  `npx tsx scripts/import-employees.ts Userlis-Final.xlsx` (upserts by `Emp_ID`; rerun
  whenever the list changes). Employee entries require a successful verification —
  numbers not in the directory cannot check in.

---

## 8. API reference

All endpoints require a session unless noted. "VMS roles" = ADMIN, HR, VISITOR.

| Endpoint | Method | Access | Purpose |
|---|---|---|---|
| `/api/visitors` | GET | VMS roles | List entries; params `period, from, to, search, type, compact=1` (compact = no image blobs, used by exports). Kiosk responses have masked phones |
| `/api/visitors` | POST | VMS roles | Create entry; validates mandatory fields/images, assigns serial + ID card (retry-safe) |
| `/api/visitors/[id]` | PATCH | VMS roles | `{action: "checkout"}` — sets `outTime`, releasing the card |
| `/api/visitors/next-id` | GET | VMS roles | Suggest a random free card number; params `type`, `exclude` |
| `/api/visitors/notify-pending` | GET | Session **or** `Bearer CRON_SECRET` | Overstay sweep + notifications |
| `/api/visitor-logins` (+`/[id]`) | GET/POST/PATCH/DELETE | ADMIN, HR | Manage kiosk accounts |
| `/api/company-logo` | GET | Any session | Logo image for the watermark (404 if unset) |
| `/api/settings/organization` | GET/PUT | ADMIN | Pools, logo, brand color, employee-ID format |
| `/api/settings/visitor-alerts` | GET/PUT | ADMIN | Overstay alert email list |
| `/api/employees/lookup` | GET | VMS roles | Verify one employee number (`?empId=`) → name, designation, department |

---

## 9. File inventory (extraction map)

**Pages** — `src/app/(dashboard)/visitors/`
- `page.tsx` — register (tabs, stats, filters, table, export)
- `new/page.tsx` — check-in form (consent, captures, ID card, devices)
- `layout.tsx` — kiosk focus-mode lifecycle (auto full-screen, cleanup on exit)
- `visitor-actions.tsx` — detail dialog, checkout + return-card popup
- `visitor-filters.tsx` — period/search filter bar
- `logins/page.tsx`, `logins/visitor-logins-manager.tsx` — kiosk account management

**API** — `src/app/api/`
- `visitors/route.ts`, `visitors/[id]/route.ts`, `visitors/next-id/route.ts`,
  `visitors/notify-pending/route.ts`
- `visitor-logins/route.ts`, `visitor-logins/[id]/route.ts`
- `company-logo/route.ts`
- `settings/organization/route.ts`, `settings/visitor-alerts/route.ts`
- `employees/lookup/route.ts` (employee-number verification; fed by
  `scripts/import-employees.ts`)
- *(shared)* `settings/password` (non-kiosk password change)

**Components** — `src/components/visitors/`
- `webcam-capture.tsx` (front/rear camera), `signature-pad.tsx`, `id-card-assigner.tsx`,
  `focus-mode-toggle.tsx`, `company-watermark.tsx`, `export-button.tsx`

**Libraries** — `src/lib/`
- `visitor-helpers.ts` (IST day-keys, date ranges, phone masking, kiosk view window)
- `visitor-report-pdf.ts` (jsPDF register report)
- `app-settings.ts` (AppSetting accessors, ID card pools, logo, brand color)
- *(shared)* `notifications.ts` (in-app + email), `email.ts` (SMTP), `auth.ts`, `prisma.ts`

**Other**
- `middleware.ts` — VISITOR-role route confinement
- `vercel.json` — overstay cron schedule
- `src/components/settings/visitor-alert-settings.tsx`, `organization-settings.tsx` — admin cards
- `src/components/shared/maternity-notify-trigger.tsx` — includes the overstay fallback call
- Prisma models: `Visitor`, `AppSetting` (+ shared `User`, `Message`, `Employee`)
- shadcn UI primitives in `src/components/ui/` and `src/app/globals.css`
  (`.focus-mode` sidebar rule); packages: `jspdf`, `xlsx`, `nodemailer`, `bcryptjs`, `next-auth`

---

## 10. Environment & deployment

| Variable | Purpose |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Postgres (Neon) |
| `NEXTAUTH_SECRET` (+ `NEXTAUTH_URL` off-Vercel) | Auth |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Alert emails (skipped silently if unset) |
| `CRON_SECRET` | Authorizes the overstay cron |
| `APP_TIMEZONE` | Visitor-day anchor (default `Asia/Kolkata`) |

Deployment notes:
- **HTTPS is mandatory** — `getUserMedia` (webcam/govt ID capture) only works on secure
  origins (or localhost).
- Kiosk tablet: log in with a VISITOR account; the section auto-enters focus mode and
  requests browser fullscreen on first tap. Rear camera is used for govt ID capture.
- Storage: images live inline in Postgres; a complete entry is ~150–550 KB. At ~20
  visitors/day the 90-day window totals roughly 0.5 GB — size the database accordingly.

## 11. Known gaps / pending work

1. **90-day purge job** — the UI promises auto-deletion after 90 days, but the actual
   scheduled cleanup is **not implemented yet**. Must ship before/with the standalone VMS.
2. **Cron on production only** — until the deployment's production branch carries
   `vercel.json`, only the session-fallback trigger fires overstay alerts.
3. ~~**Employee lookup in standalone build**~~ — resolved: employee directory imported
   from CSV (`scripts/import-employees.ts`) with auto-fill on the check-in form.
4. **Consent is UI-gating only** — no consent timestamp is stored per entry; add a column
   if compliance requires an audit trail.
