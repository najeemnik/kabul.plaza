# Kabul Plaza — کابل پلازا

Production website for **Kabul Plaza Construction & Development**.

- **Framework:** Next.js 16 (App Router, TypeScript, Cache Components)
- **Styling:** Tailwind CSS v4 with a bright travertine / alabaster / slate / sage design system
- **Languages:** فارسی/دری (default, RTL), English (LTR), پښتو (RTL)
- **Data:** PostgreSQL via Drizzle ORM — uses `DATABASE_URL` in production and an embedded PGlite PostgreSQL store for local/preview
- **Public APIs:** `GET /api/health`, `GET|POST /api/land`, `POST /api/portal`
- **Admin foundation:** secure login/logout/session/password APIs, protected customer-record APIs, and restricted audit-log access

## Development

```bash
cp .env.example .env.local
npm install
npm run db:migrate
npm run dev
```

`predev` also applies pending local migrations. The application no longer creates
or alters tables during normal startup.

## Database migrations

```bash
npm run db:generate   # create a new migration after schema changes
npm run db:migrate    # apply versioned migrations to PostgreSQL or PGlite
```

Production deployments should run `npm run db:migrate` as an explicit release
step. `DB_AUTO_MIGRATE=true` is available only for deliberately managed
single-instance deployments. The initial migration is idempotent so an existing
PGlite/PostgreSQL installation created by the former bootstrap SQL can be
upgraded without deleting customer records.

## Administrator bootstrap

No administrator credentials are stored in source code. Configure `ADMIN_EMAIL`
and a strong `ADMIN_PASSWORD` in `.env.local`, then run:

```bash
npm run admin:bootstrap
```

Remove `ADMIN_PASSWORD` from the environment after bootstrapping. To replace an
existing administrator password, explicitly set `ADMIN_RESET_PASSWORD=true`;
this revokes all existing sessions for that administrator.

## Security model

- Public `GET /api/land` returns **aggregate statistics only**. Customer names,
  phone numbers, messages, and registration records are never public.
- Private records are available only through authenticated admin endpoints:
  - `GET /api/admin/registrations/land`
  - `GET /api/admin/registrations/portal`
  - `GET /api/admin/audit-logs`
- New admin passwords use versioned SHA-384 prehashing followed by bcrypt (cost 12), preventing bcrypt’s 72-byte truncation. Legacy bcrypt passwords under 72 UTF-8 bytes remain valid; legacy passwords of 72 bytes or more must be reset by an authorized administrator or bootstrap. Sessions use random opaque tokens,
  SHA-256 token digests in the database, `HttpOnly` cookies, `SameSite=Strict`,
  `Secure` in production, absolute expiration, and idle expiration.
- State-changing admin requests require a per-session CSRF token in
  `x-csrf-token`. Password changes revoke every session for the administrator.
- Login throttling combines per-IP and per-account limits, temporary account
  lockout, and generic credential errors.
- Rate limits are stored in PostgreSQL/PGlite so they are shared across server
  instances. Raw IP addresses are not stored; HMAC identifiers are used.
- `TRUST_PROXY=false` is the safe default. Set `TRUST_PROXY=true` **only** when
  the hosting proxy overwrites or sanitizes `X-Forwarded-For`.
- Public and admin mutations require a matching Origin, JSON content type where
  applicable, bounded request bodies, strict Zod validation, and sanitization.
- Production CSP uses a per-request nonce with `strict-dynamic`; production
  scripts do not allow `unsafe-inline` or `unsafe-eval`. HSTS and the other
  security headers are configured in `next.config.ts`.
- Audit events cover admin login/logout/password changes, private-record reads,
  and newly created public registrations. Passwords, tokens, cookies, and
  secrets are redacted from audit metadata.

## Verification

```bash
npx next typegen
npx tsc --noEmit
npm run lint
npm run build
```

## Environment

See `.env.example` for the complete configuration template. Important values:

- `SECURITY_SECRET` — required in production, at least 32 random characters
- `DATABASE_URL` — PostgreSQL connection string
- `DATABASE_SSL=true` — strict SSL for managed PostgreSQL
- `PGLITE_DATA_DIR` — local PGlite directory (default `./.pglite`)
- `TRUST_PROXY` — explicit trusted-proxy declaration (default `false`)
- `ADMIN_SESSION_TTL_HOURS` / `ADMIN_SESSION_IDLE_MINUTES` — session policy
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — bootstrap command only
## راهنمای فارسی و وضعیت تحویل

- [راهنمای ماژول‌های مدیریت](docs/راهنمای-مدیریت.md)
- [استقرار، چک‌لیست پذیرش و محدودیت‌های فاز ۰۳](docs/استقرار-و-تحویل.md)

The public selector displays only recorded inventory and does not itself create
a reservation or sale. Phase 03 includes a transactional admin workflow, but
production acceptance, real PostgreSQL/TLS and shared storage testing remain
necessary. An independently supervised PostgreSQL expiry worker must be deployed for
automatic expiration. Calendar schedules and append-only financial corrections
are implemented with safeguards; see the deployment guide for operational limits.


### نقشه پروژه‌ها

نقشه تعاملی با Leaflet و کاشی‌های OpenStreetMap ارائه می‌شود؛ تنها مختصات پروژه‌های منتشرشده، غیرآرشیوی و تأییدشده منتشر می‌شود. برای تنظیم ارائه‌دهنده، حریم خصوصی، محدودیت‌ها و دستورهای آزمایش به [گزارش نقشه](docs/گزارش-نقشه-کابل.md) و `.env.example` مراجعه کنید.

### گالری پیشرفته

گالری پروژه‌ها دارای فیلتر، حالت شبکه‌ای/متنوع، نمایش تمام صفحه، ویدیوی بارگذاری‌شده و تأیید رسانه است. migrationهای 0015 و 0016 را اجرا و رسانه‌های قدیمی را پیش از نمایش مجدد در پنل بررسی و تأیید کنید. محدودیت محرمانگی فایل‌ها و دستور استقرار در [گزارش گالری](docs/گزارش-گالری-پیشرفته.md) آمده است.

### درخواست وقت بازدید

مسیر `/visit` و پنل `/admin/visits` درخواست، پیگیری با کد محرمانه و مدیریت وقت را فراهم می‌کنند. تا زمانی که مدیر برنامه و ظرفیت واقعی را برای پروژه ثبت و فعال نکند، هیچ زمانی ارائه نمی‌شود. درخواست به معنای تأیید یا رزرو واحد نیست؛ اعلان ایمیل و WhatsApp فعال نیست. راهنمای استفاده، آزمون‌ها و محدودیت‌های PostgreSQL/staging در `docs/گزارش-سیستم-وقت-بازدید.md` است.

### مقایسه واحدها

از کارت واحدهای ثبت‌شده حداکثر چهار مورد را انتخاب و در `/compare` مقایسه کنید. موجودی و قیمت از داده واقعی بارگذاری و مرتب دوباره بررسی می‌شوند؛ مقایسه تضمین موجودی یا رزرو نیست. تصاویر مفهومی حالت خالی فقط نمونه‌اند. برای توضیح قیمت، رسانه، اشتراک و محدودیت‌های آزمون، `docs/گزارش-مقایسه-آپارتمان‌ها.md` را ببینید.
