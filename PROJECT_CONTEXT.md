# Project Context — Freelance Marketplace

Reference this file (`@PROJECT_CONTEXT.md`) in Cursor prompts to keep stack, schema, flows, and conventions consistent across sessions.

---

## Overview

A **Fiverr-style freelance marketplace** built as a final-year project. Two roles: **client** and **freelancer** (a user may be `client`, `freelancer`, or `both`). Core loop: discover gigs or post requirements → exchange proposals → accept → pay → deliver → complete → review.

**Team:** 2 members. **Deployment target:** Vercel (Next.js app) + Supabase (DB, auth, storage).

---

## Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 14+ (App Router)** | Single repo; pages, layouts, route handlers, server actions |
| Language | **TypeScript** | Strict mode; generate DB types via `supabase gen types typescript` |
| Styling | **Tailwind CSS** + **shadcn/ui** | Component library in `/components/ui` |
| Database | **Supabase Postgres** | Schema lives in SQL migrations under `/supabase/migrations` — **no Prisma** |
| Auth | **Supabase Auth** | Email/password; `auth.users` extended via `public.profiles` |
| Storage | **Supabase Storage** | e.g. `gig-images` bucket for gig images and avatars |
| Data access | **`@supabase/supabase-js`** + **`@supabase/ssr`** | Browser client + server client for RSC / route handlers / middleware |
| Payments | **Razorpay** (test mode) | Orders API + Checkout.js; keys in env vars only |
| Security | **Row Level Security (RLS)** | Enabled on all public tables; policies enforce access at DB level |

### Environment variables (see `.env.example`)

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # server-only, never expose to client
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
```

---

## Database Schema (Core Tables)

Supabase provides `auth.users`. All app data lives in `public.*`. Types are generated from the live schema — do not maintain a parallel ORM schema.

### Entity relationships

```
auth.users 1──1 profiles
profiles 1──N gigs
profiles 1──N proposals (as client_id or freelancer_id)
proposals 1──1 orders
orders 1──N reviews (max 2 per order: one from client, one from freelancer)
```

### `profiles`

One row per auth user. Created on signup (trigger or server action after sign-up).

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | `text` | Display name |
| `role` | `text` | `'client'` \| `'freelancer'` \| `'both'` |
| `avatar_url` | `text` | Supabase Storage URL |
| `bio` | `text` | Optional |
| `skills` | `text[]` | Freelancer skills |
| `hourly_rate` | `numeric` | Optional |
| `created_at` | `timestamptz` | Default `now()` |

### `gigs`

Freelancer service listings.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | `gen_random_uuid()` |
| `freelancer_id` | `uuid` FK | → `profiles(id)` ON DELETE CASCADE |
| `title` | `text` | |
| `description` | `text` | |
| `category` | `text` | e.g. design, development, writing |
| `tags` | `text[]` | Optional |
| `price` | `numeric` | Base price |
| `delivery_days` | `int` | |
| `images` | `text[]` | Storage URLs |
| `status` | `text` | `'active'` \| `'paused'` (default `'active'`) |
| `created_at` | `timestamptz` | |

### `proposals`

Client initiates; freelancer accepts or rejects. May reference a gig (`gig_id`) or represent a custom requirement (nullable `gig_id`).

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `gig_id` | `uuid` FK | → `gigs(id)` ON DELETE SET NULL |
| `client_id` | `uuid` FK | → `profiles(id)` |
| `freelancer_id` | `uuid` FK | → `profiles(id)` |
| `message` | `text` | Cover letter / requirement details |
| `proposed_price` | `numeric` | |
| `proposed_days` | `int` | |
| `status` | `text` | `'pending'` \| `'accepted'` \| `'rejected'` |
| `created_at` | `timestamptz` | |

### `orders`

Created when a proposal is **accepted**. Payment and delivery tracked here.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `proposal_id` | `uuid` FK | → `proposals(id)` |
| `client_id` | `uuid` FK | → `profiles(id)` |
| `freelancer_id` | `uuid` FK | → `profiles(id)` |
| `gig_id` | `uuid` FK | → `gigs(id)` (may be null if gig deleted) |
| `amount` | `numeric` | Agreed price |
| `status` | `text` | See lifecycle below |
| `razorpay_order_id` | `text` | Set on payment initiation |
| `razorpay_payment_id` | `text` | Set after successful verification |
| `created_at` | `timestamptz` | |
| `completed_at` | `timestamptz` | Set when status → `'completed'` |

**Order status lifecycle:**

`pending_payment` → `paid` → `in_progress` → `delivered` → `completed`

Also: `cancelled`, `disputed` (for edge cases / future use).

### `reviews`

Both parties may review each other after order completion.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `order_id` | `uuid` FK | → `orders(id)` ON DELETE CASCADE |
| `reviewer_id` | `uuid` FK | → `profiles(id)` |
| `reviewee_id` | `uuid` FK | → `profiles(id)` |
| `rating` | `int` | 1–5 |
| `comment` | `text` | Optional |
| `created_at` | `timestamptz` | |

**Constraint:** `unique (order_id, reviewer_id)` — one review per person per order.

### RLS (summary)

- **gigs:** public `SELECT` for `status = 'active'`; insert/update/delete only by owning freelancer.
- **proposals:** visible to the client and freelancer on that row; writes restricted to participants.
- **orders:** visible only to client and freelancer on that order.
- **reviews:** readable where appropriate (e.g. on profiles/gigs); insert only by order participant after completion.
- **profiles:** users can read public fields; update own profile only.

---

## Main User Flows

### 1. Sign up / sign in

1. User registers with email + password (Supabase Auth).
2. On signup, insert `profiles` row with `name` and chosen `role`.
3. Middleware protects `/dashboard/*` — unauthenticated users redirect to `/login`.

### 2. Freelancer creates a gig

1. Freelancer fills form: title, description, category, price, delivery days, images.
2. Images upload to Supabase Storage (`gig-images` bucket).
3. Insert row into `gigs` with `status = 'active'`.

### 3. Client discovers and proposes

**Path A — Browse gigs**

1. Client browses/search/filters active gigs (public listing page).
2. Opens gig detail → sends proposal with message, proposed price, and delivery days.

**Path B — Direct requirement**

1. Client targets a freelancer (via gig or profile) with a custom message/requirement.
2. Same `proposals` insert; `gig_id` may or may not be set.

### 4. Freelancer responds to proposals

1. Freelancer sees incoming proposals on dashboard.
2. **Accept** → atomically: update proposal `status = 'accepted'`, insert `orders` row with `status = 'pending_payment'`.
3. **Reject** → update proposal `status = 'rejected'`.

### 5. Client pays (Razorpay)

1. Client opens order with `pending_payment`.
2. Server route `/api/razorpay/create-order` creates Razorpay order; returns checkout details.
3. Client completes Razorpay Checkout (test mode).
4. Verification route validates signature → update order: `status = 'paid'`, store `razorpay_order_id` and `razorpay_payment_id`.
5. Escrow is **logical only** for this project (no real payout infrastructure).

### 6. Delivery and completion

1. After payment, work proceeds (`paid` → `in_progress` — may be implicit or explicit).
2. Freelancer marks order **`delivered`**.
3. Client reviews delivery and marks order **`completed`** (`completed_at` set).

### 7. Reviews

1. When order is `completed`, both client and freelancer can submit a review (rating 1–5 + comment).
2. Duplicate attempts hit the unique constraint — handle gracefully in UI.
3. Aggregate ratings displayed on profiles and gig pages.

### Flow diagram

```
Signup → Profile created
              ↓
Freelancer creates gig ←──────────────────┐
              ↓                            │
Client browses gigs / posts requirement    │
              ↓                            │
Client sends proposal ──────────────────────┤
              ↓                            │
Freelancer accept/reject                     │
              ↓ (accept)                     │
Order created (pending_payment)              │
              ↓                            │
Client pays via Razorpay → paid            │
              ↓                            │
Freelancer delivers → delivered            │
              ↓                            │
Client confirms → completed                │
              ↓                            │
Both leave reviews ────────────────────────┘
```

---

## Folder Structure

```
freelance-marketplace/
├── app/                          # App Router: pages, layouts, route handlers
│   ├── (auth)/                   # login, signup (route groups optional)
│   ├── (marketing)/              # home, browse gigs (optional grouping)
│   ├── dashboard/                # protected client/freelancer dashboards
│   ├── gigs/                     # listing, detail, create/edit
│   └── api/
│       └── razorpay/             # create-order, verify-payment
├── components/
│   ├── ui/                       # shadcn/ui primitives
│   └── ...                       # feature components (GigCard, OrderStatusBadge, etc.)
├── lib/
│   ├── supabase/
│   │   ├── client.ts             # browser Supabase client
│   │   └── server.ts             # server Supabase client (cookies)
│   ├── actions/                  # server actions (optional grouping)
│   └── utils.ts                  # cn(), helpers
├── supabase/
│   └── migrations/               # .sql schema + RLS policies
├── types/
│   └── database.types.ts         # generated via supabase gen types typescript
├── middleware.ts                 # auth session refresh + route protection
├── .env.example
└── PROJECT_CONTEXT.md            # this file
```

---

## Coding Conventions

### TypeScript

- Use strict TypeScript everywhere (`.ts` / `.tsx`).
- Import generated types from `types/database.types.ts` (e.g. `Database`, `Tables<'gigs'>`).
- Prefer explicit types on function params and return values for server actions and API routes.
- Avoid `any`; use `unknown` + narrowing for external payloads (e.g. Razorpay webhooks).

### File naming

| Kind | Convention | Example |
|---|---|---|
| React components | `kebab-case.tsx` or `PascalCase.tsx` | `gig-card.tsx`, `OrderStatusBadge.tsx` |
| Route segments | `kebab-case` folders | `app/gigs/[id]/page.tsx` |
| Server actions | `actions.ts` in feature folder or `lib/actions/` | `app/gigs/actions.ts` |
| Utilities | `camelCase.ts` | `lib/format-price.ts` |
| Types | `kebab-case.types.ts` or `database.types.ts` | `types/database.types.ts` |

Match existing files in the repo when adding new ones.

### Data fetching — Server Components first

- **Default to React Server Components (RSC)** for pages that read data.
- Use **`createServerClient`** from `@supabase/ssr` in `lib/supabase/server.ts` for all server-side reads/writes.
- Pass data as props to client components; keep client components for interactivity only (forms, checkout button, filters with instant feedback).

```tsx
// app/gigs/page.tsx — pattern
import { createClient } from '@/lib/supabase/server'

export default async function GigsPage() {
  const supabase = await createClient()
  const { data: gigs, error } = await supabase
    .from('gigs')
    .select('*')
    .eq('status', 'active')
  // render ...
}
```

### Mutations

- Prefer **Server Actions** for form submissions (create gig, send proposal, update order status).
- Use **Route Handlers** (`app/api/.../route.ts`) for Razorpay and other third-party callbacks.
- Perform multi-step writes (accept proposal + create order) in a **Postgres function** or single transaction where atomicity matters.

### Client-side Supabase

- Use `lib/supabase/client.ts` only in **Client Components** (realtime, auth listeners, client-only flows).
- Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.

### Components

- shadcn/ui for primitives (`Button`, `Input`, `Dialog`, `Badge`, etc.).
- Tailwind for layout and spacing; avoid inline styles.
- Extract reusable UI: `GigCard`, `ProposalList`, `OrderStatusBadge`, `ReviewForm`.

### Auth & middleware

- `middleware.ts` refreshes session via `@supabase/ssr` and guards protected routes.
- Check role (`client` / `freelancer` / `both`) in server actions or RLS — not only in UI.

### Error handling

- Always handle Supabase `{ data, error }` responses.
- Show user-friendly toast/message on failure; log details server-side.
- Handle edge cases: failed payment, deleted gig (`gig_id` null), duplicate review.

### Git commits

- Small, focused commits: `feat: add gig listing page`, `fix: proposal status not updating`.
- Feature branches: `feat/auth`, `feat/razorpay-integration`.
- Never commit `.env`.

---

## Key Routes (planned)

| Route | Purpose |
|---|---|
| `/` | Landing / home |
| `/gigs` | Browse active gigs |
| `/gigs/[id]` | Gig detail + send proposal |
| `/gigs/new`, `/gigs/[id]/edit` | Freelancer gig CRUD |
| `/login`, `/signup` | Auth |
| `/dashboard` | Role-aware dashboard (orders, proposals) |
| `/api/razorpay/create-order` | Create Razorpay order |
| `/api/razorpay/verify` | Verify payment signature |

---

## Out of scope (stretch / future)

- Real-time messaging (Socket.io or Supabase Realtime)
- Admin panel
- Dispute resolution workflow
- Real escrow payouts to freelancers

Build the **core loop end-to-end** before stretch features.

---

## Quick reference for prompts

When asking Cursor to implement a feature, include:

1. `@PROJECT_CONTEXT.md`
2. The specific table(s) or flow affected
3. Whether the work is server component, server action, or API route
4. Any RLS policy implications

Example: *"@PROJECT_CONTEXT.md Add server action for freelancer to mark order as delivered. Update `orders.status` to `'delivered'`. Only the assigned freelancer should succeed — enforce via RLS and a check in the action."*
