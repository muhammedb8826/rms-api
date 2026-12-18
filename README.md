# Restaurant Management API

NestJS backend for POS, Kitchen Display, Inventory, Staff, and Analytics.

## Setup

1. Create a Postgres database named `restaurant` (or match `.env`).
2. Copy env values into `.env` and follow the [Keycloak and manual subscription setup](docs/KEYCLOAK.md).
3. Install and run:

```bash
npm install
npm run start:dev
```

API: `http://localhost:3001`  
Health: `GET /health`  
KDS WebSocket: `ws://localhost:3001/kds`

### Database seed

Seed initial demo data (idempotent — safe to re-run):

```bash
npm run seed
```

This creates:

- Restaurant settings (ETB, 15% tax)
- Admin owner from `.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`)
- Sample staff users (manager, cashier, waiter, chef, barista)
- Suppliers + ingredients (linked)
- Menu categories + items
- Floor tables
- Recipes linked to menu items
- Sample customers

Staff sign in with verified Keycloak accounts matching their RMS email.

## Auth

- `GET /auth/identity` returns the public realm and client settings
- `POST /auth/keycloak` completes the authorization code flow with PKCE
- `GET /auth/subscription` returns current activation and renewal information
- `POST /users` — owner/manager creates staff user

Send `Authorization: Bearer <token>` on protected routes.

## System design

See [docs/RMS_SYSTEM_DESIGN.md](./docs/RMS_SYSTEM_DESIGN.md) for the full SRS and technical blueprint (JWT auth, single restaurant, phased roadmap).

## Modules

| Area | Base path | Features |
|------|-----------|----------|
| Settings | `/settings` | restaurant name, tax, service charge, currency |
| POS / Orders | `/orders` | dine-in/takeaway/delivery; discounts; voids; add/remove items; payment + inventory status |
| Tables | `/tables` | status + floor plan coordinates |
| Payments | `/payments` | cash/card/wallet, splits, refunds (simulated gateway) |
| Cash | `/cash/sessions` | open/close register sessions |
| KDS | `/kds` | tickets by station, item status, live WS updates |
| Inventory | `/inventory` | stock ledger, low-stock alerts, purchase orders |
| Suppliers | `/suppliers` | supplier master data |
| Recipes | `/recipes` | ingredient links + food cost % |
| Customers | `/customers` | CRM profiles |
| Reservations | `/reservations` | table bookings, seat, cancel |
| Staff | `/staff` | shifts, attendance, payroll summary |
| Analytics | `/analytics/dashboard` | revenue, margins, peak hours, top items |
| Users | `/users` | role/permission management |

## Roles

`owner`, `manager`, `cashier`, `waiter`, `chef`, `barista`

Permissions: cash drawer, voids, sensitive reports.

## Frontend guide

See [FRONTEND.md](./FRONTEND.md) for request/response examples for every endpoint.
