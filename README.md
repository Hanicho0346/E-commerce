# Threadline

**A print-on-demand marketplace where independent designers sell their artwork on apparel and earn a royalty on every sale.**

[![CI](https://github.com/Hanicho0346/E-commerce/actions/workflows/ci.yml/badge.svg)](https://github.com/Hanicho0346/E-commerce/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-6-092E20?logo=django)
![DRF](https://img.shields.io/badge/DRF-3.16-a30000)
![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-test%20mode-635BFF?logo=stripe&logoColor=white)

![Threadline home page](docs/screenshots/home.jpg)

---

## The problem

Small artists can't afford to buy stock, run a shop and handle shipping just to find out whether a design sells.
Threadline lets them upload artwork, choose which garments it appears on and set their own royalty. The platform
prints on demand, takes payment, manages stock of the blank garments and shows each designer exactly what they
have earned.

There are three kinds of user:

| Role | What they can do |
|------|------------------|
| **Customer** | Browse and filter designs, choose colour and size, check out, pay with Stripe, track orders, review products they bought |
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
- **Stripe payments done properly.** PaymentIntents are created with an idempotency key. The webhook checks the
  Stripe signature, records each event id so duplicate deliveries are ignored, compares the amount received with
  the order total, and flags payments that arrive after an order was cancelled for a manual refund instead of
  failing in a retry loop.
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
    UI["Next.js 16 app<br/>React Query · zod · Stripe Elements"]
  end
  UI -- "JWT (REST /api/v1)" --> API
  UI -- "card details (never touch our server)" --> Stripe[(Stripe)]
  Stripe -- "signed webhook" --> API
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
    common/               error envelope, request-ID logging, permissions, health check
    accounts/             email-based User with roles, DesignerProfile, JWT auth
    catalog/              Garment, GarmentVariant (stock), Design (moderation), Product, Review
    orders/               Order, OrderItem, services.py (checkout/state machine), stats.py
    payments/             Stripe PaymentIntents, signed and idempotent webhook, simulated mode
  tests/                  pytest suite (auth, catalogue, orders, payments, reviews)
frontend/
  app/                    App Router pages (shop, product, checkout, orders, dashboard, staff, …)
  components/             UI building blocks with loading, empty and error states
  context/                AuthContext (JWT session), CartContext (guest cart in localStorage)
  lib/                    typed API client with token refresh, React Query hooks, types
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
| POST | `/api/v1/payments/intent/` | owner | Create a Stripe PaymentIntent |
| POST | `/api/v1/payments/webhook/` | Stripe | Signed and idempotent event handling |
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
| `amara@threadline.dev`, `lukas@threadline.dev`, `mei@threadline.dev` | Designers with sales data |
| `staff@threadline.dev` | Staff (also a Django superuser) |

### Payments

- **No Stripe keys + `DJANGO_DEBUG=true`:** the checkout shows a clearly labelled *simulated* payment. This mode is
  turned off automatically when `DEBUG` is false.
- **Stripe test mode:** set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
  then run `stripe listen --forward-to localhost:8000/api/v1/payments/webhook/`. Pay with `4242 4242 4242 4242`.

## Testing and quality

```bash
cd backend  && pytest --cov        # API, business rules, webhooks, permissions
cd frontend && npm test            # API client (token refresh, errors), cart logic, redirect safety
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

- Uploads to S3/R2 behind a CDN
- Designer payout reports with Stripe Connect
- Order confirmation emails sent from a background worker
- Live mock-up preview of a design on each garment colour

## License

MIT
