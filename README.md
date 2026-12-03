# Kabul Plaza — کابل پلازا

Production website for **Kabul Plaza Construction & Development**.

- **Framework:** Next.js 16 (App Router, TypeScript, Cache Components)
- **Styling:** Tailwind CSS v4 with a bright travertine / alabaster / slate / sage design system
- **Languages:** فارسی/دری (default, RTL), English (LTR), پښتو (RTL)
- **Data:** PostgreSQL via Drizzle ORM — uses `DATABASE_URL` in production and an embedded PGlite PostgreSQL store for local/preview
- **APIs:** `GET /api/health`, `GET|POST /api/land`, `POST /api/portal`
- **Security:** Zod validation, parameterized queries, IP rate limiting, honeypot fields, same-origin + JSON content-type enforcement, HTTP security headers, no `dangerouslySetInnerHTML`

## Development

```bash
npm install
npm run dev
```

## Verification

```bash
npx next typegen
npx tsc --noEmit
npm run lint
npm run build
```

## Environment

- `DATABASE_URL` — PostgreSQL connection string (optional; falls back to PGlite)
- `DATABASE_SSL=true` — enable strict SSL for managed PostgreSQL
- `PGLITE_DATA_DIR` — override the local PGlite data directory (default `./.pglite`)
