# Agariss Bill Desk— Next.js UI Migration Package

## Production-style source structure

- `src/app/` — Next.js routes, layouts, and API handlers
- `src/app/(auth)/` — authentication routes
- `src/app/(workspace)/` — authenticated workspace routes and shared shell layout
- `src/app/api/v1/` — versioned REST API routes
- `src/components/layout/` — application shell and shared layout components
- `src/features/` — feature-focused modules such as records and legacy UI
- `src/config/` — application configuration and navigation
- `src/lib/` — database, authentication, and other shared infrastructure
- `public/` — static assets and legacy browser resources
- `prisma/` — database schema and migrations

This package restores the supplied original Agariss Bill Desk interface as the root application route (`/`) while retaining the existing Next.js + Prisma + PostgreSQL project foundation and API routes.

## UI fidelity implementation

- `reference/VyaparFlow_Reference.html` — untouched copy of the supplied reference HTML.
- `public/legacy/markup.html` — original body markup, with style and script tags separated for loading.
- `public/legacy/scripts/00.js` through `16.js` — the 17 original classic JavaScript blocks, kept separate and loaded in their original order.
- `src/app/globals.css` — original CSS blocks extracted from the reference file.
- `src/components/LegacyVyaparFlow.tsx` — React client component that mounts the original markup and loads its scripts (no iframe).
- `src/app/page.tsx` — serves the faithful original UI at `/`.

This is a fidelity-first migration bridge: the UI and original browser-side behavior are retained, but the original browser-side data service still uses localStorage. It is **not yet** a complete conversion of every legacy workflow to PostgreSQL-backed React components. The existing APIs and Prisma foundation remain in the project for that next migration stage. Do not describe this package as a fully production-ready SaaS release.

## Requirements

- Node.js 20.9+
- npm
- PostgreSQL (needed for the existing authentication/API features)

## Windows setup

1. Extract the ZIP.
2. Open the project folder in VS Code or Kiro.
3. Copy `.env.example` to `.env` and set a valid PostgreSQL connection string in `DATABASE_URL`.
4. Open PowerShell in the project folder and run:

```powershell
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

5. Open `http://localhost:3000` to see the original Agariss Bill Desk interface.

`npm install` and `npm run dev` both run Prisma Client generation automatically in this package. If you only want to inspect the UI without using the database APIs, the root UI itself does not require a database connection.

## Existing backend foundation

The project retains the initial Prisma schema, authentication routes, business membership API, and generic record API. The legacy UI is not yet connected to those APIs; its existing localStorage behavior remains as in the supplied HTML.

## Important

- Keep `reference/VyaparFlow_Reference.html` unchanged as the design/behavior source of truth.
- Do not redesign the UI during subsequent migration.
- Migrate module behavior to typed React components and PostgreSQL APIs incrementally, then remove the legacy bridge only after visual and functional parity is verified.
