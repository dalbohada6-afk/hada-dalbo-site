# Hada Dalbo — Project Documentation

**Hada Dalbo** is an all-in-one wholesale and retail online marketplace tailored for Somaliland (**Hargeisa**, **Borama**, and **Burco**). The customer and admin interfaces are written in Somali (Af-Soomaali) and backed by **Supabase** (PostgreSQL, Auth, and Storage).

---

## 1. Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend Framework** | React 19 + TypeScript | Component-based single-page application (SPA) |
| **Build Tool** | Vite 8 (`@vitejs/plugin-react`) | Dev server (port 3000) and production bundling |
| **Styling & Icons** | Tailwind CSS v4 (`@tailwindcss/vite`) + Lucide React | Responsive UI styling and iconography |
| **Backend & Database** | Supabase (`@supabase/supabase-js`) | PostgreSQL database, Row Level Security (RLS), and client queries |
| **Authentication** | Supabase Auth | Customer accounts, admin login, and session persistence |
| **File Storage** | Supabase Storage | Public buckets for product/seller media and refund evidence photos |
| **Messaging Links** | `wa.me` & `mailto:` | Direct WhatsApp support, customer refund notifications, and email support |

> **Note on unused template packages:** `express` and `@google/genai` are listed in `package.json` from the starter template, but the live app runs directly as a React + Vite frontend talking to Supabase and does not currently call them.

---

## 2. Project Structure

```text
├── index.html                        # App HTML entry point
├── metadata.json                     # App name and description
├── package.json                      # Dependencies and npm scripts
├── .env.example                      # Required environment variable template
├── supabase/
│   └── schema.sql                    # Baseline PostgreSQL schema & RLS policies
└── src/
    ├── main.tsx                      # React bootstrap
    ├── App.tsx                       # Root router/switcher between Customer & Admin modes
    ├── index.css                     # Tailwind CSS v4 import & global styles
    ├── types.ts                      # TypeScript domain models & status enums
    ├── data/
    │   └── seed.ts                   # Initial/fallback catalog, sellers, drivers, categories
    ├── assets/images/                # Local bundled hero & sample product imagery
    ├── hooks/
    │   ├── useAdminAuth.ts           # Supabase Auth session & admin_users verification
    │   └── useMarketplaceStore.ts    # Central app state, cart, orders, settings & sync logic
    ├── lib/
    │   ├── supabase.ts               # Supabase client initialization & URL/key sanitization
    │   ├── supabaseSync.ts           # app_settings fetch/upsert & non-blocking sync helpers
    │   ├── supabaseProducts.ts       # Product & product_images CRUD with admin checks
    │   ├── supabaseOrders.ts         # Customer order creation, reads & admin status updates
    │   └── supabaseRefunds.ts        # Refund evidence upload, submission & admin resolution
    ├── utils/
    │   └── imageUpload.ts            # Client-side image compression & Storage upload helper
    └── components/
        ├── AuthGate.tsx              # Customer sign-in / sign-up modal/gate
        ├── ProductMedia.tsx          # Product photo renderer with local visual fallbacks
        ├── StatusUtils.ts            # Shared Somali status labels & badge styling
        ├── customer/
        │   ├── CustomerApp.tsx       # Customer shell, bottom/top nav & tab routing
        │   ├── ProductCard.tsx       # Reusable product listing card (retail/wholesale)
        │   ├── ProductDetailView.tsx # Product details, wholesale tiers & add-to-cart
        │   ├── CartAndCheckout.tsx   # Cart, address selection & Zaad/eDahab/COD checkout
        │   └── OrdersAndProfile.tsx  # Dalabyadayda (orders + refunds) & Akoonkayga (support)
        └── admin/
            ├── AdminLogin.tsx        # Admin sign-in & re-authentication screen
            ├── AdminDashboard.tsx    # Admin shell & tab navigation
            ├── AdminProducts.tsx     # Product catalog & image management
            ├── AdminSellers.tsx      # Merchant directory management
            ├── AdminOrders.tsx       # Order workflow, driver assignment & escrow status
            ├── AdminRefunds.tsx      # Refund review, fee calculation & WhatsApp alerts
            ├── AdminFinance.tsx      # Commission, payouts & fee settings
            └── AdminCategories.tsx   # Category overrides & app_settings editor
```

---

## 3. How the Application Works

The app operates in **two modes** controlled from `src/App.tsx`:

1. **Customer Mode (`customer`)** — Marketplace storefront for browsing, buying, tracking orders, requesting refunds, and contacting support.
2. **Admin Mode (`admin`)** — Protected management console (`Maamul`) gated behind Supabase Auth and verified against the `public.admin_users` table.

### State Management Flow

- `src/hooks/useMarketplaceStore.ts` acts as the single state hub for categories, sellers, products, drivers, orders, payouts, cart, customer profile, user refund requests, and live app settings.
- Live operational records (**products**, **orders**, **refund requests**, and **app settings**) are read from and persisted to Supabase through dedicated modules under `src/lib/`.
- When a user signs in as a customer, `src/App.tsx` triggers `refreshUserRefundRequests()` so **Dalabyadayda** reflects the latest decisions and fee breakdowns from `public.refund_requests`.

---

## 4. Feature Breakdown

### Customer Tabs (`CustomerApp.tsx`)

| Tab | Somali Label | Capabilities |
| --- | --- | --- |
| `home` | **Bogga Hore** | Featured items, new arrivals, special offers, and city context |
| `categories` | **Qaybaha** | Browse products by category |
| `search` | **Raadi** | Search and filter marketplace products |
| `cart` | **Gaadhiga** | Manage quantities (auto-applies wholesale pricing when min qty is met), choose city/address, and pay via **Mobile Money (Zaad / eDahab)** or **Cash on Delivery** |
| `orders` | **Dalabyada** | View order lifecycle, escrow state, submit refund requests (`Codso Refund`), upload photo evidence, and view admin refund decisions & fee breakdowns |
| `profile` | **Akoonka** | Saved addresses, **Caawinaad & Taageero** (live WhatsApp link, phone, clickable `mailto:` email), interactive **Ilaalinta Escrow** 3-step modal, and quick inline settings editor for admins |

### Admin Tabs (`AdminDashboard.tsx`)

| Tab | Somali Label | Capabilities |
| --- | --- | --- |
| `overview` | **Guudmar** | High-level marketplace stats and quick navigation |
| `products` | **Alaabta** | Create, edit, hide/show, and delete products with photo uploads to `hada-dalbo-media` |
| `sellers` | **Ganacsatada** | Manage merchant shops, city, verification status, and shop images |
| `orders` | **Dalabyada** | Advance order statuses (`Pending` → `Confirmed` → `Processing` → `Ready for pickup` → `Picked up` → `On the way` → `Delivered` → `Completed` / `Cancelled`), assign drivers, and manage escrow status |
| `refunds` | **Codsiyada Refund** | Review customer refund requests, verify policy acceptance and clickable evidence photo thumbnails, apply/override return-shipping fees, approve/reject, and send pre-filled **`WhatsApp Ogeysiis`** alerts |
| `finance` | **Maaliyadda & Komishanka** | Track commissions, seller payouts, and edit global fees/settings |
| `categories` | **Qaybaha** | Manage categories, commission overrides, and live `public.app_settings` (`whatsapp_number`, `support_phone`, `support_email`, `return_shipping_fee`) |

---

## 5. Key Business Workflows

### A. Wholesale & Retail Pricing + Commission

- Products support both `retailPrice` and optional `wholesalePrice` / `wholesaleMinQty`.
- When cart quantity reaches `wholesaleMinQty`, the checkout automatically applies wholesale pricing (`isWholesaleApplied = true`).
- Each order item records `commissionRate` (using category override if configured, otherwise the default rate), `commissionAmount`, and `sellerNet`.

### B. Dynamic Support & Fee Settings (`public.app_settings`)

- Support contact info (`whatsapp_number`, `support_phone`, `support_email`) and `return_shipping_fee` (default `1.00`) are stored in `public.app_settings` (`id = 'default'`).
- Customer support links always load the latest values directly from Supabase:
  - WhatsApp link: `https://wa.me/<digits_only>?text=...`
  - Email link: `mailto:<support_email>?subject=Caawinaad%20-%20Hada%20Dalbo`
- Admins can edit and save these fields directly from **Maamul** settings (`AdminCategories` / `AdminFinance`) or via the inline **Wax ka beddel** editor on **Akoonka**; `saveSupportSettingsToSupabase()` performs a real Supabase `UPDATE` (falling back to `UPSERT`) and returns exact error messages if RLS or network issues occur.

### C. Escrow Protection

- Order payments start with `escrow_status = 'Held'`.
- Customers cannot directly change `escrow_status` to `'Refunded'`.
- The **Ilaalinta Escrow** card in **Caawinaad & Taageero** opens a 3-step Somali explainer modal with a direct WhatsApp button pre-filled for escrow support.

### D. Refund Request, Evidence Upload & Admin Approval Flow

1. **Customer Request (`Codso Refund`)**
   - Available on orders not already `Cancelled` (`La Joojiyay`) with `refund_status = 'None'`.
   - If the order has already left `Pending` (`Sugaya`), a warning explains that unless a valid defect with clear evidence is provided, `return_shipping_fee` from `public.app_settings` will be deducted.
   - Customer must accept the policy checkbox (`policy_accepted = true`), select a reason, optionally enter details, and optionally attach an image (`<input type="file" accept="image/*" />`).
   - Selected images upload to Supabase Storage bucket **`refund-evidence`** under `<user_id>/<timestamp>-<sanitized_name>`, and the public URL is saved to `public.refund_requests.evidence_url`. Already-uploaded URLs are cached on retry so users don't re-upload on a failed submit.
   - The request inserts into `public.refund_requests` and marks `public.orders.refund_status = 'Requested'`.
2. **Admin Review (`Codsiyada Refund`)**
   - Displays customer policy acceptance, reason, details, and a clickable thumbnail for `evidence_url`.
   - Toggle between **valid defect (no fee)** and **unclear reason (deduct `return_shipping_fee`)**, with a manual override field for `return_fee_deducted`.
   - Live breakdown displays **Total**, **Return Fee (`-return_fee_deducted`)**, and **Net Refund (`total - return_fee_deducted`)**.
   - **Approving** saves `return_fee_deducted`, `net_refund_amount`, `admin_note`, and sets `refund_requests.status = 'Refunded'`, `orders.escrow_status = 'Refunded'`, `orders.refund_status = 'Refunded'`, `orders.refunded_at`, and `orders.status = 'Cancelled'`.
   - **Rejecting** saves `admin_note` and marks the request and order refund status as `'Rejected'`.
   - Once processed, a **`WhatsApp Ogeysiis`** button builds a `wa.me` link pre-filled with the customer's Somali phone number (normalized to `252...`), order code/number, status, fee breakdown, and admin note.
3. **Customer Visibility (`Dalabyadayda`)**
   - Matches each order to its latest `public.refund_requests` row by `order_id` or `order_code`.
   - Renders a status banner showing **La Ansixiyay & Waa La Celiyay**, **La Diiday**, or **Sugaya Hubin**, any `admin_note`, total order amount, return fee deducted, net refund amount, and a clickable evidence link.

---

## 6. Database Schema & Storage

### PostgreSQL Tables (Supabase)

| Table | Purpose |
| --- | --- |
| `public.app_settings` | Singleton row (`id = 'default'`) storing WhatsApp, phone, email, and `return_shipping_fee` |
| `public.admin_users` | Allowlist mapping Supabase Auth `user_id` (`uuid`) to authorized admins |
| `public.categories` | Product categories and optional commission overrides |
| `public.sellers` | Merchant profiles, shop names, cities, and verification flags |
| `public.products` | Wholesale/retail catalog, stock, flags (`featured`, `new_arrival`, `special_offer`) |
| `public.product_images` | Additional product gallery image records queried by `supabaseProducts.ts` |
| `public.drivers` | Delivery driver directory |
| `public.orders` | Orders, line items (`jsonb`), totals, status, escrow state, and refund status columns |
| `public.refund_requests` | Refund requests linked to orders (`order_id`, `order_code`), evidence URL, fees, decision, and notes |
| `public.payouts` | Seller payout records (defined in baseline schema; UI currently manages payouts locally until fully synced) |

> **Schema alignment note:** `supabase/schema.sql` serves as the baseline setup script. The live Supabase project includes additional/updated columns queried by the frontend—such as `orders.order_code`, `orders.user_id`/`customer_id`, `refund_requests.order_code` (UUID `id` and `bigint` `order_id`), and `product_images`. When cloning to a new Supabase project, align those columns with `src/lib/supabaseOrders.ts`, `src/lib/supabaseProducts.ts`, and `src/lib/supabaseRefunds.ts`.

### Supabase Storage Buckets

- **`hada-dalbo-media`** (public read, admin write): Compressed product photos and seller shop images uploaded via `src/utils/imageUpload.ts` (falls back to compressed JPEG data URLs if upload fails).
- **`refund-evidence`** (authenticated customer upload, public read): Customer defect evidence photos uploaded via `src/lib/supabaseRefunds.ts`.

---

## 7. Authentication & Security Model

- **No hardcoded admin email or password:** Admin privileges are checked dynamically by verifying that the signed-in Supabase user's `user_id` exists in `public.admin_users` (via `useAdminAuth.ts` and guarded helper functions inside `supabaseProducts.ts`, `supabaseOrders.ts`, and `supabaseRefunds.ts`).
- **Row Level Security (RLS):**
  - `app_settings`: Public read, admin-only write.
  - `products`: Public read for visible items (`hidden = false`), admin-only write.
  - `admin_users`: Authenticated users can only read their own row.
  - `refund_requests`: Authenticated customers can insert/read only their own requests; admins can read and update all requests.
  - *Production hardening note:* Baseline prototype policies on `categories`, `sellers`, `drivers`, `orders`, and `payouts` in `supabase/schema.sql` use permissive `allow_all_*` rules and should be restricted to appropriate authenticated/admin policies before full production launch.
- **Environment Keys:** Only public client-safe Supabase values (`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`) are exposed to the browser. Never commit service-role keys or secrets.

---

## 8. Setup & Local Commands

### Environment Variables (`.env.example`)

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="YOUR_SUPABASE_PUBLISHABLE_KEY"
```

### Common Scripts (`package.json`)

```bash
npm install      # Install dependencies
npm run dev      # Start Vite dev server on port 3000
npm run lint     # Run TypeScript type checking (tsc --noEmit)
npm run build    # Build production bundle to dist/
npm run preview  # Preview the production build locally
```

### Initial Supabase Setup Checklist

1. Run `supabase/schema.sql` in the Supabase SQL Editor (and align `order_code` / `product_images` columns if setting up a fresh project).
2. Create an Auth user for the admin account and insert its `user_id` and `email` into `public.admin_users`.
3. Ensure both Storage buckets (`hada-dalbo-media` and `refund-evidence`) exist with proper upload/read policies.
4. Confirm `public.app_settings` has the row with `id = 'default'`.

---

## 9. Security & Data-Integrity Hardening (2026-12-26 audit)

Applied to the live project via the migration `supabase/migrations/20261226090000_security_audit_fixes.sql`:

- **Products:** removed the permissive `allow update products` / `allow_insert_products_temp` policies; only `admin_users` can write products. Public reads only return rows with `is_hidden = false`.
- **Orders (`public.enforce_order_integrity()` trigger):** customer inserts are recomputed server-side from `public.products` / `public.categories` — unit price (retail vs wholesale tier), line totals, commission, seller net, subtotal, flat $2.00 delivery fee, total, `order_code`, status `Sugaya`, escrow `Held`, refund status `None`, and owner (`auth.uid()`). Stock is checked and decremented atomically; hidden / out-of-stock products or insufficient stock are rejected. Client-sent prices and statuses are ignored.
- **Refund requests:** customers can only insert their own `Pending` request for their own refund-eligible order. `public.handle_refund_request_insert()` forces all admin/financial fields to safe defaults, validates evidence URLs against the caller's own `refund-evidence` folder, and atomically sets the order's `refund_status = 'Requested'`. `public.handle_refund_request_update()` lets admins decide a pending request exactly once, computes `net_refund_amount` and `approved_by`, and updates the order (Cancelled / escrow Refunded / refund Refunded, or refund Rejected) in the same transaction.
- **Storage:** the media bucket used by the app is `hadda-dalbo-media` (admin-only uploads/updates/deletes, public reads). `refund-evidence` is limited to 10 MB and `image/*`, and authenticated users may only upload under `<auth.uid()>/...`. Evidence files remain publicly readable by URL (needed by existing links) — move to a private bucket + signed URLs if that exposure is unacceptable.
- **Client alignment:** `src/lib/supabaseRefunds.ts` performs one atomic write per refund action and relies on the triggers; `src/lib/supabaseOrders.ts` normalizes numeric item ids and persists payment method, provider, subtotal and delivery instructions; cart quantities are clamped to live stock; fabricated demo profile/payout/cart data was removed.
- **Not covered:** sellers, categories, commission rates, driver assignment and payouts are still partly local-only (see project documentation); the legacy `supabase/schema.sql` is superseded by the live schema plus this migration.
