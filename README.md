# shoeX

A production-ready rebuild of the shoeX footwear store: the original vanilla-JS
front end was migrated to **Next.js (App Router) + React + TypeScript**, with the
design preserved pixel-for-pixel (the original CSS is carried over verbatim in
`src/app/globals.css`, and the DOM structure and class names are unchanged).

## Stack

| Concern        | Technology                              |
| -------------- | --------------------------------------- |
| Framework      | Next.js 16 (App Router) + React 19       |
| Language       | TypeScript                              |
| Styling        | Tailwind CSS v4 + the original stylesheet |
| Animation      | GSAP + Motion                           |
| Backend        | Next.js route handlers                  |
| Database       | PostgreSQL                              |
| ORM            | Prisma 7 (driver adapter: `@prisma/adapter-pg`) |
| Auth           | Auth.js (NextAuth v5, credentials + JWT) |
| Images         | Cloudinary (falls back to `public/uploads`) |
| Validation     | Zod                                     |
| Tests          | Vitest                                  |
| Deployment     | Vercel + a managed PostgreSQL database   |

## Features

- Storefront: hero slideshow, collection dial, product gallery with per-photo
  carousel, filters (category, size, sale, in stock, sort, search), product
  dialog, bag, saved items.
- Checkout with server-side repricing, stock and coupon guards inside a
  serializable transaction, and order IDs like `SX-13790FEE42AD`.
- Coupon codes with expiry dates, minimum spend and per-customer limits.
- Order tracking by order ID (owner-scoped).
- Admin dashboard: sales analytics, inventory, orders, coupons, product editor
  with an in-browser image cropper.

## Getting started

```bash
npm install
cp .env.example .env      # then edit DATABASE_URL
npx prisma generate
npm run db:push          # create the tables
npm run seed             # create the admin account
npm run dev
```

The catalogue seeds itself on the first request, so there is nothing else to
load.

### Environment variables

| Variable                | Purpose                                          |
| ----------------------- | ------------------------------------------------ |
| `DATABASE_URL`          | PostgreSQL connection string                     |
| `AUTH_SECRET`           | Auth.js signing secret (`npx auth secret`)        |
| `AUTH_TRUST_HOST`       | `true` when running behind a proxy or on Vercel   |
| `CLOUDINARY_CLOUD_NAME`  | Optional; enables Cloudinary uploads             |
| `CLOUDINARY_API_KEY`    | Optional                                        |
| `CLOUDINARY_API_SECRET` | Optional                                        |
| `ADMIN_EMAIL`           | Admin account created by `npm run seed`           |
| `ADMIN_PASSWORD`        | Password for that admin account                  |

## Scripts

| Command            | Description                              |
| ------------------ | ---------------------------------------- |
| `npm run dev`      | Development server on http://localhost:3000 |
| `npm run build`    | Production build                         |
| `npm start`        | Serve the production build               |
| `npm run typecheck`| TypeScript check without emitting        |
| `npm test`         | Unit tests for pricing, coupons and reports |
| `npm run db:push`  | Sync the Prisma schema to the database    |
| `npm run db:migrate` | Create a Prisma migration             |
| `npm run seed`     | Create the admin (and demo customer)      |

Demo accounts after seeding: `[REDACTED]` (admin) and
`[REDACTED]` / `[REDACTED]` (customer).

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Provision PostgreSQL (Vercel Postgres, Neon, Supabase, Railway, …) and set
   `DATABASE_URL`, `AUTH_SECRET` and `AUTH_TRUST_HOST` in the project settings.
3. Run `npx prisma migrate deploy` (or `npm run db:push`) and `npm run seed`
   against the production database once.
4. Deploy. Catalogue images are served from `public/assets`; product uploads go
   to Cloudinary when configured.

## Project layout

```
prisma/            schema, seed
src/app/           routes (storefront, /admin, /signin, /account, /api/*)
src/components/    storefront and admin UI
src/lib/           pricing rules, orders, coupons, auth, prisma, reporting
src/app/globals.css  the preserved original design
tests/             unit tests
```
