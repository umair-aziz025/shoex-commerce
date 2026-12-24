<div align="center">

# 👟 shoeX

**A cinematic footwear e-commerce experience built with Next.js.**

*An independent footwear and accessories concept from Jhelum, Pakistan.*

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-111111?style=for-the-badge&logo=nextdotjs&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=111111" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" />
  <img alt="GSAP" src="https://img.shields.io/badge/GSAP-88CE02?style=for-the-badge&logo=gsap&logoColor=111111" />
  <img alt="Motion" src="https://img.shields.io/badge/Motion-animation-FF5500?style=for-the-badge" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <img alt="Prisma 7" src="https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma&logoColor=white" />
  <img alt="Auth.js" src="https://img.shields.io/badge/Auth.js-JWT-764ABC?style=for-the-badge" />
  <img alt="Cloudinary" src="https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white" />
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" />
</p>

[Screenshots](#-screenshots) · [Features](#-features) · [Architecture](#-architecture-overview) · [Quick Start](#-quick-start) · [Deployment](#-deployment)

</div>

---

## 📖 Overview

shoeX is a full-stack footwear and accessories storefront with an animated obsidian, ivory and electric-orange visual identity. It rebuilds the original shoeX interface using the Next.js App Router, React and TypeScript, pairing an interactive shopping experience with a protected store management dashboard and PostgreSQL persistence.

Customers can discover collections, choose size and colour variants, save products, manage a shopping bag, redeem coupons and track orders. Store managers can maintain products, inventory, discounts, coupons and order records from a central dashboard.

> **Project status:** Demo storefront and commerce workflows. This repository does not provide a running hosted database; configure a new PostgreSQL instance (Neon recommended) to run the full-stack application. Cash on delivery and manual bank transfer are recorded as payment methods. Bank transfer references and payment status are tracked by the application; they are not independently verified by a payment gateway. Courier tracking is not integrated. Production configuration and security review are required before accepting real orders.

## 📸 Screenshots

> Captures from the original shoeX storefront ([Shoex-Store](https://github.com/umair-aziz025/Shoex-Store)) showing the visual design and demo workflows carried into this Next.js rebuild. They are reference screenshots from the earlier implementation, not fresh captures of the current deployment.

### 🏠 Cinematic Storefront

[![Urban X-01 hero campaign with collection switcher and floating navigation](docs/screenshots/store.jpg)](docs/screenshots/store.jpg)

### 🛍️ Product Experience & Admin Inventory

| Product quick view | Inventory management |
| :---: | :---: |
| [![Court 02 product with 40% discount, image controls and size selection](docs/screenshots/product.jpg)](docs/screenshots/product.jpg) | [![Admin inventory dashboard with search, stock, discounts and editing controls](docs/screenshots/inventory.jpg)](docs/screenshots/inventory.jpg) |

*Select any screenshot to view it at full size. Product imagery and catalogue data are illustrative demos.*

## 🎨 Campaign Artwork

<p align="center">
  <img src="public/assets/hero-stage.webp" width="32%" alt="Urban sneaker campaign artwork" />
  <img src="public/assets/hero-court-stage.webp" width="32%" alt="Court sneaker campaign artwork" />
  <img src="public/assets/hero-terrain-stage.webp" width="32%" alt="Terrain boot campaign artwork" />
</p>

*Bundled campaign assets, not screenshots of the live application.*

## ✨ Features

### 🛍️ Customer Experience

- Cinematic three-campaign hero carousel, animated collection dial and floating navigation dock.
- Responsive product catalogue with category, size, availability, discount, price sorting and search controls.
- Multi-image product galleries, photo carousels, size and colour selection, and saved products.
- Shopping bag, checkout, server-calculated pricing and promotional coupon redemption.
- Featured homepage coupons with a countdown and copy-code action.
- Customer accounts and owner-scoped order tracking with status updates.

### 🎛️ Store Management

- Authenticated admin dashboard with sales analytics and inventory reporting.
- Product creation, editing, publication and deletion.
- Multiple product images and in-browser cropping and adjustments.
- Size and colour variants, variant-level stock and product percentage discounts.
- Coupon management with percentage discounts, expiry, minimum spend, per-customer usage limits, redemption counts and homepage featuring.
- Order management, payment methods, transfer references and payment-status controls.

### 🔐 Server-Side Commerce

- Auth.js credentials authentication, hashed passwords and JWT sessions.
- Admin route guards and customer-owned order access.
- Zod validation and server-side price, stock and coupon verification.
- Serializable order transactions to guard against conflicting stock or coupon redemptions.
- WebP upload type and size checks, with optional Cloudinary storage.

## 🧱 Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16, App Router |
| Frontend | React 19, TypeScript |
| Styling | Tailwind CSS v4 and custom CSS |
| Motion | GSAP, Motion |
| API | Next.js route handlers |
| Authentication | Auth.js / NextAuth v5, bcryptjs |
| Database | PostgreSQL |
| ORM | Prisma 7, PostgreSQL driver adapter |
| Validation | Zod |
| Media storage | Cloudinary; local filesystem for development |
| Testing | Vitest, Node.js API integration tests |
| Deployment target | Vercel and Neon PostgreSQL (or another PostgreSQL provider) |

## 🏗️ Architecture Overview

```mermaid
flowchart TD
    U["Customer"] --> UI["Next.js storefront · React"]
    A["Store manager"] --> ADM["Protected admin dashboard"]
    UI --> API["Next.js route handlers"]
    ADM --> API
    API --> AUTH["Auth.js · JWT sessions"]
    AUTH --> GUARD["Role and ownership checks"]
    API --> VAL["Zod validation"]
    GUARD --> SVC["Commerce services"]
    VAL --> SVC
    SVC --> CAT["Catalogue · variants"]
    SVC --> CHECK["Pricing · coupons · orders"]
    SVC --> REPORT["Inventory · sales reporting"]
    CAT --> ORM["Prisma ORM"]
    CHECK --> TX["Serializable transactions"]
    TX --> ORM
    REPORT --> ORM
    AUTH --> ORM
    ORM --> DB[("PostgreSQL")]
    ADM --> UP["WebP image editor"]
    UP --> MEDIA["Protected upload handler"]
    MEDIA --> CLOUD["Cloudinary"]
    MEDIA -. "Local development" .-> LOCAL["public/uploads"]
```

## 🔁 Checkout Workflow

```mermaid
flowchart TD
    A["Select products and variants"] --> B["Shopping bag"]
    B --> C["Apply product discounts"]
    C --> D["Server quote and coupon validation"]
    D --> E{"Valid stock, coupon and total?"}
    E -->|No| B
    E -->|Yes| F["Delivery and payment method"]
    F --> G["Create order in database transaction"]
    G --> H["Recheck inventory and coupon usage"]
    H --> I{"Transaction succeeds?"}
    I -->|No| B
    I -->|Yes| J["Order receipt and tracking ID"]
    J --> K["Admin updates order and payment status"]
    K --> L["Customer tracks own order"]
```

The order total is the discounted product subtotal minus any eligible coupon savings, plus delivery. Product discounts are applied before coupons. Final totals and stock availability are calculated on the server.

## 🗃️ Database Model

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    PRODUCT ||--o{ VARIANT : contains
    COUPON o|--o{ ORDER : applied_to
    USER {
      string id PK
      string email
      string passwordHash
      string role
    }
    PRODUCT {
      string id PK
      string name
      int price
      int discount
      string gallery
      boolean active
    }
    VARIANT {
      string id PK
      string productId FK
      string size
      string color
      int stock
    }
    COUPON {
      string id PK
      string code
      int percent
      int minimum
      int customerLimit
      boolean featured
    }
    ORDER {
      string id PK
      string userId FK
      string couponId FK
      int total
      string status
      string paymentMethod
      string paymentStatus
    }
```

The schema also maintains a metadata record for catalogue seeding. Order lines and image galleries are stored as serialized JSON in the current model.

## ⚡ Quick Start

### 📋 Prerequisites

- Node.js 22 LTS (use a release compatible with Next.js 16 and Prisma 7).
- npm and an accessible PostgreSQL database. [Neon](https://neon.tech/) is the recommended hosted provider; local PostgreSQL also works.
- Optional Cloudinary account for durable product image storage.

### 📦 Local Installation

```bash
git clone https://github.com/umair-aziz025/shoex-commerce.git
cd shoex-commerce
npm ci
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`. Configure the environment variables before running Prisma.

```bash
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The demo catalogue is initialized on the first relevant request. The seed command requires explicitly configured admin credentials and creates a customer only when both customer variables are set. No default account passwords are provided. Choose different strong passwords of at least 12 characters (up to 72 UTF-8 bytes for bcrypt).

## 🔑 Environment Variables

Copy `.env.example` to `.env` and replace placeholder values with your own. Keep real credentials outside version control.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL (Neon pooled connection string recommended for deployment) |
| `AUTH_SECRET` | Strong random Auth.js signing secret |
| `AUTH_TRUST_HOST` | Proxy/trusted host configuration |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary product environment name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret, server only |
| `ADMIN_EMAIL` | Admin account email for seeding |
| `ADMIN_PASSWORD` | Unique admin password for seeding (required) |
| `CUSTOMER_EMAIL` | Optional explicitly provisioned customer email; required for API integration tests |
| `CUSTOMER_PASSWORD` | Unique customer password; required if customer email is set |
| `SEED_ROTATE_PASSWORDS` | Set to `true` temporarily to rotate a configured existing account password; defaults to false |
| `NEXT_PUBLIC_BANK_NAME` | Optional recipient bank name (public checkout information) |
| `NEXT_PUBLIC_BANK_ACCOUNT_TITLE` | Recipient account title (public) |
| `NEXT_PUBLIC_BANK_ACCOUNT_NUMBER` | Receiving account number (public) |
| `NEXT_PUBLIC_BANK_IBAN` | Receiving IBAN (public) |
| `NEXT_PUBLIC_BANK_BRANCH` | Receiving branch (public) |

Generate an authentication secret with:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Get Cloudinary credentials from the [Cloudinary Console](https://console.cloudinary.com/). Do not use `NEXT_PUBLIC_` prefixes for these secrets.

Manual bank transfer is disabled unless all five bank variables are set at build time. These specific variables are intentionally public checkout information, not bank login credentials. Set only approved business receiving details and rebuild/redeploy when they change. Never enter banking passwords, PINs or OTPs.

### 🔄 Existing Account Passwords

Updating source code does not reset passwords already stored in PostgreSQL. To rotate a previously seeded account, set its existing email and a new unique password in the relevant environment variables, temporarily set `SEED_ROTATE_PASSWORDS=true`, and run `npm run seed` against the intended database. Then remove the rotation flag and provisioning credentials from the runtime environment if no longer needed. Rotation preserves the existing account ID, role and orders. Existing sessions may remain valid until their normal expiry; rotate `AUTH_SECRET` if all sessions must be invalidated, which signs out existing users.

For production, leave the optional customer variables unset unless intentionally provisioning a customer. Review previously created accounts separately; this script does not delete existing customers.

## 📂 Project Structure

```text
shoex-commerce/
├── prisma/
│   ├── migrations/        # Database migration history
│   ├── schema.prisma      # Commerce data models
│   ├── seed.ts            # Account provisioning
│   └── seed-config.ts     # Explicit credential validation
├── public/assets/         # Campaign and catalogue artwork
├── src/
│   ├── app/
│   │   ├── api/           # Store and admin route handlers
│   │   ├── account/       # Customer account
│   │   ├── admin/         # Protected management dashboard
│   │   ├── signin/        # Authentication page
│   │   └── globals.css    # Storefront visual system
│   ├── components/       # Storefront and admin React components
│   └── lib/              # Auth, pricing, orders, coupons, Prisma and reporting
├── tests/                # Business rules and API tests
├── .env.example
├── prisma.config.ts
└── package.json
```

## 🧪 Testing & Development

| Command | Action |
| --- | --- |
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm start` | Serve production build |
| `npm run typecheck` | Check TypeScript |
| `npm test` | Run business-rule unit tests |
| `npm run test:api` | Run API tests against a running app |
| `npm run db:push` | Sync schema to a development database |
| `npm run db:migrate` | Create and apply a development migration |
| `npm run seed` | Provision configured admin and optional customer accounts |

Run the API suite only against a disposable test database, with the application running and `TEST_BASE_URL` pointing to it. Configure both admin and customer credentials, seed the test database, then run the API tests using those same values. Tests may create or modify orders, inventory and coupons.

## 🚀 Deployment

1. Import the GitHub repository into [Vercel](https://vercel.com/).
2. Create a new PostgreSQL database in the [Neon Console](https://console.neon.tech/) and copy its connection string into `DATABASE_URL` in Vercel. You may use another PostgreSQL provider if preferred. The repository does not contain a live database or credentials.
3. Configure Cloudinary for persistent uploads; the local filesystem fallback is intended only for development.
4. Use a build command such as `npx prisma generate && npm run build`.
5. Apply committed migrations with `npx prisma migrate deploy` against the intended database.
6. Provision a production admin with explicitly configured credentials; leave optional customer provisioning unset unless needed. Rotate any previously seeded default-password accounts separately.
7. Verify authentication, order and coupon validation, image uploads and database backups in staging before launch.

## 🛡️ Production Readiness

- [x] Externalize bank details; bank transfer disabled unless configured.
- [ ] Confirm approved public receiving details and remove any historic bank values before publication.
- [x] Remove default account credentials and make customer provisioning opt-in.
- [ ] Review existing database accounts, rotate previously seeded passwords, and review demo catalogue initialization.
- [ ] Review Git history for secrets and private data before making the repository public.
- [ ] Configure durable Cloudinary storage and PostgreSQL backups.
- [ ] Review dependency security, authentication rate limits, admin permissions and logging.
- [ ] Add appropriate store policies, delivery rules, and payment verification procedures.
- [x] Add proprietary All Rights Reserved notice for original shoeX code.
- [ ] Confirm rights to all product imagery and preserve applicable third-party licenses.

## 🗺️ Roadmap

- Optional payment-gateway integration and verified payment webhooks.
- Courier integration and shipment notifications.
- Production account provisioning, monitoring and checkout hardening.
- Automated deployment checks and expanded browser-based integration tests.

## 👨‍💻 Author

**Umair Aziz** — [GitHub](https://github.com/umair-aziz025)

## 📄 License

Copyright © 2026 Umair Aziz. All rights reserved. Original proprietary shoeX code is governed by the [LICENSE](LICENSE) notice. Third-party dependencies and assets retain their respective licenses.
