# Threadline

**A print-on-demand marketplace for Ethiopia, where independent Ethiopian designers sell their artwork on apparel and earn a royalty in Birr on every sale.**

Prices are in Ethiopian Birr (ETB), customers pay with Telebirr, CBE Birr, M-Pesa or a card through
[Chapa](https://chapa.co), delivery addresses use Ethiopian regions and sub-cities, and the whole interface is
available in **English and Amharic (አማርኛ)**.

[![CI](https://github.com/Hanicho0346/E-commerce/actions/workflows/ci.yml/badge.svg)](https://github.com/Hanicho0346/E-commerce/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-6-092E20?logo=django)
![DRF](https://img.shields.io/badge/DRF-3.16-a30000)
![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white)
![Chapa](https://img.shields.io/badge/Payments-Chapa%20(ETB)-7DC400)
![i18n](https://img.shields.io/badge/UI-English%20%2B%20%E1%8A%A0%E1%88%9B%E1%88%AD%E1%8A%9B-078930)

![Threadline home page](docs/screenshots/home.jpg)

---

## The problem

Small artists in Addis Ababa, Hawassa or Bahir Dar can't afford to buy stock, run a shop and handle delivery
just to find out whether a design sells.
Threadline lets them upload artwork, choose which garments it appears on and set their own royalty. The platform
prints on demand, takes payment, manages stock of the blank garments and shows each designer exactly what they
have earned.

There are three kinds of user:

| Role | What they can do |
|------|------------------|
| **Customer** | Browse and filter designs, choose colour and size, check out with an Ethiopian delivery address, pay with Telebirr, CBE Birr, M-Pesa or card via Chapa, track orders, review products they bought |
| **Designer** | Upload artwork for review, put approved designs on garments, set royalties, list or unlist products, see sales and royalty analytics |
| **Staff** | Approve or reject designs (rejected designs are pulled from sale automatically), move orders through fulfilment, see operations metrics |

## Screenshots

| Shop with filters | Product page |
|---|---|
| ![Shop](docs/screenshots/shop.jpg) | ![Product](docs/screenshots/product.jpg) |
| **Designer studio** | **Staff moderation** |
| ![Designer dashboard](docs/screenshots/dashboard.jpg) | ![Staff console](docs/screenshots/staff.jpg) |

## Engineering highlights

These are the parts that go beyond a basic CRUD app:

- **Stock reservation that can't oversell.** Checkout locks the garment variant rows (`SELECT … FOR UPDATE`) in a
  fixed id order, checks every line, then decrements stock in one transaction. Two shoppers can't buy the last unit,
  and concurrent checkouts can't deadlock. Repeated lines for the same variant are merged before the check.
  See [`apps/orders/services.py`](backend/apps/orders/services.py).
- **Order state machine.** Orders can only move along allowed steps
  (`pending_payment → paid → shipped → delivered`, and cancellation). The status is checked again after the row
  lock is taken, so the expiry job can never cancel an order a webhook marked paid a moment earlier. Side effects
  run exactly once: stock is released on cancellation and `units_sold` updates on payment.
- **Reservations expire.** Unpaid orders hold stock for 30 minutes. The `release_expired_orders` command (run from
  cron) returns their stock.
- **Prices are never trusted from the client.** A product's price is always `garment.base_price + royalty`,
  calculated on the server. Money is stored as `Decimal`, never as a float. Order lines keep a snapshot of the
  price, royalty and title at checkout, so editing a product later never changes old orders.
- **Chapa payments that are never taken on trust.** The API starts a Chapa hosted checkout with a unique
  transaction reference per attempt. The customer's return, Chapa's callback and the signed webhook (HMAC-SHA256)
  all lead to the same step: the API asks Chapa's *verify* endpoint itself, and only marks the order paid when the
  status is `success`, the currency is ETB and the amount equals the order total. Each reference is recorded so
  duplicate notifications are ignored, and payments that arrive after an order was cancelled are flagged for a
  manual refund instead of failing in a retry loop.
- **Built for Ethiopia.** Delivery addresses are region (the 14 regional states and chartered cities), city,
  sub-city/woreda and a landmark, with no postal code. Phone numbers are validated as Ethiopian mobile numbers
  (`09…`/`07…`, stored as `+251…`) on both client and server. Royalties are set in Birr (50–1,500 ETB).
- **English and Amharic.** A small typed i18n layer: the compiler rejects an Amharic catalogue with a missing or
  extra key, messages support placeholders and plurals, and money and dates are formatted with the `en-ET` and
  `am-ET` locales. The chosen language is kept in a cookie, so pages render on the server in that language.
- **Design moderation.** Uploads are checked with Pillow (real format, minimum 400 px, size limit), so the file
  extension and content type aren't trusted. Uploading new artwork for a design sends it back for review.
- **Verified-purchase reviews.** Only customers with a paid order for a product can review it, once each. This is
  enforced in the API and by a database constraint.
- **Consistent error format.** Every API error returns `{"error": {"code", "message", "details"}}`. The frontend
  maps field errors onto the matching form inputs and shows business errors (such as "only 2 left") as written.
- **Designer analytics.** Units sold, gross sales, royalties earned and a six-month series are calculated in SQL
  with `TruncMonth`, with empty months filled in.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js 16 app (English + Amharic)<br/>React Query · zod"]
  end
  UI -- "JWT (REST /api/v1)" --> API
  UI -- "redirect to hosted checkout" --> Chapa[(Chapa<br/>Telebirr · CBE Birr · M-Pesa · cards)]
  Chapa -- "callback + signed webhook" --> API
  API -- "verify transaction" --> Chapa
  subgraph Backend
    API["Django 6 + DRF<br/>accounts · catalog · orders · payments"]
    API --> DB[(PostgreSQL)]
    API --> Media[(Media storage)]
    Cron["cron: release_expired_orders"] --> API
  end
```

```
backend/
  config/                 settings (12-factor, env-driven), URLs, WSGI
  apps/
    common/               error envelope, request-ID logging, permissions, health check, Ethiopian regions/phones
    accounts/             email-based User with roles, DesignerProfile, JWT auth
    catalog/              Garment, GarmentVariant (stock), Design (moderation), Product, Review
    orders/               Order, OrderItem, services.py (checkout/state machine), stats.py
    payments/             Chapa checkout, verification, signed and idempotent webhook, simulated mode
  tests/                  pytest suite (auth, catalogue, orders, payments, reviews)
frontend/
  app/                    App Router pages (shop, product, checkout, orders, dashboard, staff, …)
  components/             UI building blocks with loading, empty and error states
  context/                AuthContext (JWT session), CartContext (guest cart in localStorage)
  lib/                    typed API client with token refresh, React Query hooks, types, i18n (en + am)
  tests/                  Vitest + Testing Library
```

### Data model

```mermaid
erDiagram
  User ||--o| DesignerProfile : has
  User ||--o{ Design : uploads
  Design ||--o{ Product : "printed as"
  Garment ||--o{ Product : "base for"
  Garment ||--o{ GarmentVariant : "size × colour (stock)"
  User ||--o{ Order : places
  Order ||--|{ OrderItem : contains
  OrderItem }o--|| GarmentVariant : reserves
  OrderItem }o--|| Product : "snapshot of"
  Product ||--o{ Review : receives
  User ||--o{ Review : writes
```

Stock is kept on **GarmentVariant** (for example Classic Tee / Black / M), because in print-on-demand every design
printed on that blank draws from the same stock.

## API

Interactive OpenAPI docs are at **`/api/docs/`** (Swagger) and **`/api/redoc/`** when the backend is running.

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/api/v1/auth/register/` · `login/` · `refresh/` · `logout/` | public | JWT auth with refresh-token rotation and a blacklist |
| GET | `/api/v1/products/?search=&garment=&color=&size=&max_price=&ordering=` | public | Filterable, paginated catalogue |
| GET | `/api/v1/products/{slug}/` · `related/` · `reviews/` | public | Product detail with stock per variant |
| POST | `/api/v1/products/{slug}/reviews/` | verified buyer | Add a review |
| POST | `/api/v1/orders/` | customer | Checkout: validates and reserves stock, creates an unpaid order |
| POST | `/api/v1/orders/{id}/cancel/` | owner | Cancel an unpaid order and release its stock |
| POST | `/api/v1/payments/checkout/` | owner | Start a Chapa checkout; returns the hosted `checkout_url` |
| POST | `/api/v1/payments/verify/` | owner | Re-check the payment with Chapa after the customer returns |
| GET | `/api/v1/payments/chapa/callback/?trx_ref=` | Chapa | Callback; verified with Chapa before use |
| POST | `/api/v1/payments/chapa/webhook/` | Chapa | Signed and idempotent event handling |
| CRUD | `/api/v1/designer/designs/` · `designer/products/` | designer | Studio management |
| GET | `/api/v1/designer/stats/` | designer | Sales and royalty analytics |
| POST | `/api/v1/staff/designs/{id}/approve/` · `reject/` | staff | Moderation |
| POST | `/api/v1/staff/orders/{id}/status/` | staff | Fulfilment steps |

## Getting started

### Option A: Docker (recommended)

```bash
cp .env.example .env          # then set DJANGO_SECRET_KEY and POSTGRES_PASSWORD
docker compose up --build
```

- Web app: http://localhost:3000
- API docs: http://localhost:8000/api/docs/
- Django admin: http://localhost:8000/admin/

The first start runs migrations and seeds demo data.

### Option B: run locally

**Backend** (Python 3.12+; uses SQLite unless `DATABASE_URL` is set):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp ../.env.example ../.env
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

**Frontend** (Node 20+):

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

### Demo accounts

After `seed_demo`, every account below uses the password set in `SEED_PASSWORD` (see `.env.example`):

| Email | Role |
|---|---|
| `customer@threadline.dev` | Customer with order history |
| `selam@threadline.dev`, `dawit@threadline.dev`, `meron@threadline.dev` | Designers with sales data |
| `staff@threadline.dev` | Staff (also a Django superuser) |

### Payments

- **No Chapa key + `DJANGO_DEBUG=true`:** the checkout shows a clearly labelled *simulated* payment. This mode is
  turned off automatically when `DEBUG` is false.
- **Chapa test mode:** create an account at [dashboard.chapa.co](https://dashboard.chapa.co), then set
  `CHAPA_SECRET_KEY` (a `CHASECK_TEST-…` key) and `CHAPA_WEBHOOK_SECRET`, and point the dashboard's webhook at
  `https://<your-api>/api/v1/payments/chapa/webhook/`. `FRONTEND_URL` is where Chapa sends the customer back.
  Chapa's test mode shows test Telebirr, CBE Birr and card details on its checkout page.
- Delivery is free from 3,000 ETB, otherwise 200 ETB (`FREE_SHIPPING_THRESHOLD`, `FLAT_SHIPPING_FEE`).

## Deploying

The API and database run on [Render](https://render.com) from [`render.yaml`](render.yaml); the Next.js site runs
on [Vercel](https://vercel.com). Both have free plans.

**1. API and database on Render**

1. In Render choose **New → Blueprint** and pick this repository. It creates `threadline-api` (the backend Docker
   image, in Frankfurt) and a `threadline-db` PostgreSQL database.
2. When asked, set `CORS_ALLOWED_ORIGINS` and `FRONTEND_URL` to your Vercel address (for example
   `https://threadline.vercel.app`, no trailing slash) and choose a `SEED_PASSWORD` for the demo accounts.
3. The first start runs migrations and seeds the demo catalogue. Check `https://<api>.onrender.com/api/health/`.

**2. Frontend on Vercel**

1. Import the repository with **Root Directory** `frontend`.
2. Add the environment variable `NEXT_PUBLIC_API_URL=https://<api>.onrender.com` and redeploy. The value is
   built into the site, so every change needs a new deployment.
3. For preview deployments, also set `CORS_ALLOWED_ORIGIN_REGEXES` on Render, for example
   `^https://threadline-[a-z0-9-]+\.vercel\.app$`.

**Payments:** the blueprint sets `PAYMENTS_DEMO_MODE=true`, so the hosted demo offers the labelled simulated
payment. Add `CHAPA_SECRET_KEY` and `CHAPA_WEBHOOK_SECRET` in Render to take real payments through Chapa; demo mode
then switches itself off. Point Chapa's webhook at `https://<api>.onrender.com/api/v1/payments/chapa/webhook/`.

**Free plan limits**

- The API sleeps after 15 minutes without traffic, so the first request after that takes up to a minute.
- Render's free PostgreSQL database expires after 30 days. For a longer-lived demo, use a paid plan or point
  `DATABASE_URL` at another PostgreSQL host such as Neon.
- There is no persistent disk. Demo images are restored on every start, but designs uploaded on the live site
  disappear on the next restart; a real deployment should store uploads in S3 or Cloudflare R2.

## Testing and quality

```bash
cd backend  && pytest --cov        # API, business rules, webhooks, permissions
cd frontend && npm test            # API client, cart logic, redirect safety, Birr formatting, phones, translations
cd frontend && npm run lint && npm run typecheck
```

GitHub Actions runs on every push and pull request:

- **Backend:** `ruff`, a check for missing migrations, `manage.py check --deploy`, and pytest on **PostgreSQL**.
- **Frontend:** ESLint, TypeScript, Vitest and a production build.
- **Docker:** both images are built.

## Security

- JWT access tokens last 15 minutes and are kept in memory only. Refresh tokens rotate and are blacklisted on
  logout.
- Staff accounts can't be created through sign-up, and every role check is enforced by the API (the frontend
  guards are only for convenience).
- Login and sign-up are rate-limited, with global limits for anonymous and signed-in users.
- Production settings refuse to start without a secret key, and enable HSTS, secure cookies, an SSL redirect,
  `nosniff` and `X-Frame-Options: DENY`.
- Uploaded files are checked by their content, and the `?next=` redirect only accepts same-site paths.
- Logs carry an `X-Request-ID` correlation id. Unexpected errors are logged with a stack trace, and the client only
  ever sees a generic message.

**Known trade-off:** the refresh token is kept in `localStorage`, so the frontend and API can be deployed on
different origins. A same-site deployment should move it to an `httpOnly` cookie.

## Roadmap

- Uploads to S3/R2 behind a CDN (needed for user uploads to survive restarts on Render)
- Designer payouts to Telebirr or bank accounts with Chapa transfers
- More languages (Afaan Oromo, Tigrinya) on the same i18n layer
- Order confirmation emails sent from a background worker
- Live mock-up preview of a design on each garment colour

## License

MIT
