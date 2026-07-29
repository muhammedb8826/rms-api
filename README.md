# Restaurant Management API

NestJS backend for POS, Kitchen Display, Inventory, Staff, and Analytics.

## Setup

1. Create a Postgres database named `restaurant` (or match `.env`).
2. Copy env values into `.env`.
3. Install and run:

```bash
npm install
npm run start:dev
```

API: `http://localhost:3001`  
Health: `GET /health`  
KDS WebSocket: `ws://localhost:3001/kds`

### Seeded admin

On startup, the app will create an owner account from `.env` if `ADMIN_EMAIL` and
`ADMIN_PASSWORD` are set.

- Email: `ADMIN_EMAIL`
- Password: `ADMIN_PASSWORD`
- Name: `ADMIN_NAME` (optional, defaults to `System Admin`)

Change the default admin password before using this outside local development.

## Auth

- `POST /auth/login` — get JWT
- `POST /users` — owner/manager creates staff user

Send `Authorization: Bearer <token>` on protected routes.

## Modules

| Area | Base path | Features |
|------|-----------|----------|
| POS / Orders | `/orders` | dine-in, takeaway, online, delivery; discounts; voids |
| Tables | `/tables` | status + floor plan coordinates |
| Payments | `/payments` | cash/card/wallet, split bills (simulated gateway) |
| KDS | `/kds` | tickets by station, item status, live WS updates |
| Inventory | `/inventory` | stock, low-stock alerts, purchase orders |
| Recipes | `/recipes` | ingredient links + food cost % |
| Staff | `/staff` | shifts, attendance, payroll summary |
| Analytics | `/analytics/dashboard` | revenue, margins, peak hours, top items |
| Users | `/users` | role/permission management |

## Roles

`owner`, `manager`, `cashier`, `waiter`, `chef`, `barista`

Permissions: cash drawer, voids, sensitive reports.

## Frontend guide

See [FRONTEND.md](./FRONTEND.md) for request/response examples for every endpoint.
