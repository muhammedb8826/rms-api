# Qenenia RMS — Software Requirements & Technical System Design

**Product:** Qenenia Restaurant Management System (RMS)  
**Version:** 1.0  
**Stack:** NestJS · TypeORM · PostgreSQL · Next.js · Socket.IO · JWT  
**Scope constraints:** Single restaurant (no multi-branch), NestJS JWT auth (no Keycloak), no Kafka/Redis required for v1

---

## 1. Product goals and assumptions

### Goals

Qenenia RMS is a single-restaurant operational platform covering POS, kitchen display, floor/tables, menu & recipes, inventory & procurement, staff, payments, light CRM/reservations, and management analytics.

### Assumptions

| Assumption | Decision |
|------------|----------|
| Tenancy | One restaurant per deployment / database |
| Branches | Out of scope for v1; schema reserved for future `branchId` |
| Auth | JWT + bcrypt passwords; roles + permission flags |
| Currency | Configurable (default ETB) |
| Tax | Configurable percent + optional service charge |
| Payments | Simulated gateway (cash / card / mobile wallet) |
| Realtime | Socket.IO for KDS |
| Frontend | One Next.js staff app with role-gated routes |

### Out of scope (v1)

- Keycloak / OAuth / SSO
- Multi-tenant SaaS and multi-branch
- Kafka, Redis, BullMQ as required infrastructure
- Offline-first local branch server
- Full GL / ERP / bank reconciliation
- Customer QR self-ordering portal (documented for later)
- Physical printer / cash-drawer drivers (API hooks only)

---

## 2. Interfaces

| Interface | Users | Implementation |
|-----------|-------|----------------|
| Admin / management | Owner, manager | Next.js routes: dashboard, menu, settings, staff, inventory |
| POS | Cashier, waiter, manager | `/pos` |
| Floor / waiter | Waiter, cashier | `/floor` |
| Kitchen (KDS) | Chef, barista, waiter | `/kds` + WebSocket `/kds` |
| Customer portal | Guests | Future (`menu.qenenia.com`) |

---

## 3. Domain modules

```
src/modules/
  auth/           JWT login, change password
  users/          Staff accounts, roles, permissions
  settings/       Restaurant name, tax, service charge, currency
  menu/           Categories, items, (future modifiers/variants)
  tables/         Floor plan, table status
  orders/         POS orders, discounts, voids, line edits
  payments/       Tender, splits, refunds
  cash/           Cash register sessions
  kds/            Kitchen tickets + gateway
  recipes/        Recipe ↔ ingredients, costing
  inventory/      Ingredients, stock movements, POs
  suppliers/      Supplier master data
  customers/      CRM profiles
  reservations/   Table reservations
  staff/          Shifts, attendance, payroll summary
  analytics/      Dashboard KPIs
```

---

## 4. Order workflow and state model

Avoid a single status for every concern. Use orthogonal dimensions:

| Dimension | Values | Owner |
|-----------|--------|-------|
| Order status | `pending`, `confirmed`, `preparing`, `ready`, `served`, `completed`, `cancelled` | Fulfillment lifecycle |
| Item kitchen status | `queued`, `preparing`, `ready`, `served`, `voided` | KDS |
| Payment status | `unpaid`, `partially_paid`, `paid`, `refunded` | Payments |
| Inventory status | `pending`, `consumed`, `released` | Inventory (set when stock deducted) |

### Configurable order flow (`settings.orderFlowMode`)

| Mode | Pattern |
|------|---------|
| `standard` | Order → kitchen → ready → serve → guest pays house → complete |
| `waiter_float` | Open waiter float → order → waiter pays reception → kitchen (pay = approval) → ready → serve → complete; guest pays waiter offline |

### Standard dine-in happy path

```mermaid
sequenceDiagram
  participant POS
  participant Orders
  participant KDS
  participant Payments
  participant Inventory

  POS->>Orders: create order (paymentStatus=unpaid)
  POS->>Orders: send-to-kitchen
  Orders->>KDS: tickets appear
  KDS->>Orders: item preparing then ready
  POS->>Payments: pay splits
  Payments->>Orders: paymentStatus=paid, status=completed
  Payments->>Inventory: deduct via recipes, ledger entries
```

### Waiter-float happy path

```mermaid
sequenceDiagram
  participant Admin
  participant Waiter
  participant Reception
  participant Kitchen

  Admin->>Waiter: opening float
  Waiter->>Reception: create order then pay from float
  Reception->>Kitchen: paid = approved, fire KOT
  Kitchen->>Waiter: ready then served
  Waiter->>Waiter: collect from guest offline
  Admin->>Waiter: close float / settle
```

### Business rules

1. Dine-in requires `tableId`; table → `occupied` on create.
2. Tax = `(subtotal − discount) × taxRate`; service charge applied if configured.
3. **Standard:** full payment → `paymentStatus=paid`, order `completed`, inventory consumed, table `dirty`.
4. **Waiter float:** full payment → `paid` + auto send-to-kitchen; complete when served; guest collection not tracked.
5. Cancel open unpaid order → table `available`; inventory not consumed.
6. Void requires `canVoidOrders`; recalc totals.
7. Cash tender requires `canAccessCashDrawer` and an open cash session when cash sessions are enforced.
8. Waiter-float payments require an open float for the order’s server.

---

## 4b. Database migrations

Schema is managed with TypeORM migrations (`DB_SYNC=false`).

| Command | Purpose |
|---------|---------|
| `npm run migration:run` | Apply pending migrations (fresh DB) |
| `npm run migration:baseline` | Mark InitialSchema applied on a DB that was built with sync |
| `npm run migration:generate -- src/database/migrations/Name` | Diff entities → new migration |
| `npm run migration:revert` | Revert last migration |
| `npm run migration:show` | List applied / pending |

Optional: `DB_MIGRATIONS_RUN=true` runs pending migrations on API boot.

## 5. Entity relationship (core)

```mermaid
erDiagram
  User ||--o{ Order : serves
  RestaurantTable ||--o{ Order : has
  Order ||--|{ OrderItem : contains
  Order ||--o{ Payment : receives
  MenuCategory ||--|{ MenuItem : groups
  MenuItem ||--o| Recipe : has
  Recipe ||--|{ RecipeIngredient : uses
  Ingredient ||--o{ RecipeIngredient : in
  Ingredient ||--o{ StockMovement : ledger
  Supplier ||--o{ Ingredient : supplies
  Supplier ||--o{ PurchaseOrder : fulfills
  PurchaseOrder ||--|{ PurchaseOrderItem : lines
  Customer ||--o{ Reservation : books
  RestaurantTable ||--o{ Reservation : reserved
  User ||--o{ CashSession : opens
  RestaurantSettings ||--|| RestaurantSettings : singleton
```

### Money

Use PostgreSQL `numeric` / TypeORM `decimal`. Never floating-point for money.

---

## 6. API surface (summary)

| Area | Base | Key endpoints |
|------|------|---------------|
| Auth | `/auth` | `POST /login`, `POST /change-password` |
| Users | `/users` | CRUD permissions |
| Settings | `/settings` | `GET`, `PATCH` |
| Menu | `/menu` | categories, items CRUD |
| Tables | `/tables` | CRUD, status, floor-plan |
| Orders | `/orders` | create, send kitchen, discount, void, add/remove items |
| Payments | `/payments` | create splits, refund, list by order |
| Cash | `/cash/sessions` | open, close, current |
| KDS | `/kds` | tickets, item status; WS `/kds` |
| Inventory | `/inventory` | ingredients, adjust, movements, POs |
| Suppliers | `/suppliers` | CRUD |
| Recipes | `/recipes` | create, list, costing, update |
| Customers | `/customers` | CRUD |
| Reservations | `/reservations` | create, list, cancel, seat |
| Staff | `/staff` | shifts, attendance, payroll |
| Analytics | `/analytics` | dashboard |

Full request/response shapes: see [FRONTEND.md](../FRONTEND.md).

---

## 7. Permission matrix

### Roles

`owner` · `manager` · `cashier` · `waiter` · `chef` · `barista`

### Flags

| Flag | Purpose |
|------|---------|
| `canAccessCashDrawer` | Cash payments / cash sessions |
| `canVoidOrders` | Void line items |
| `canViewSensitiveReports` | Analytics / payroll |

### Capability → who

| Capability | Roles / flags |
|------------|---------------|
| Settings, menu admin, suppliers | owner, manager |
| POS create/pay | owner, manager, cashier, waiter |
| Discount | owner, manager, cashier |
| Void | `canVoidOrders` |
| Cash | `canAccessCashDrawer` |
| KDS | owner, manager, waiter, chef, barista |
| Inventory / PO | owner, manager |
| Recipes write | owner, manager, chef |
| Staff / payroll | owner, manager |
| Customers / reservations | owner, manager, waiter, cashier |

Sensitive actions (refund, large discount, stock adjust) should leave audit-friendly records (`StockMovement`, payment refund rows).

---

## 8. Frontend route map (`rms`)

| Route | Purpose | Roles |
|-------|---------|-------|
| `/login` | Auth | public |
| `/dashboard` | KPIs | management + reports flag |
| `/floor` | Floor plan + edit | POS roles |
| `/pos` | Order entry + pay + cash session | POS roles |
| `/kds` | Kitchen display | KDS roles |
| `/menu` | Menu admin | management |
| `/inventory` | Stock + POs | management |
| `/recipes` | Recipes + costing | recipe roles |
| `/customers` | CRM | management / front-of-house |
| `/reservations` | Bookings | management / front-of-house |
| `/staff` | Users, shifts, attendance | management |
| `/settings` | Tax, currency, branding | management |

---

## 9. Development roadmap

| Phase | Focus | Deliverables |
|-------|-------|--------------|
| 1 Foundation | Auth, settings, roles, design doc | JWT, settings singleton, docs |
| 2 Core ops | POS, menu, tables, KDS, payments | Separated payment status, line edits, cash sessions |
| 3 Supply chain | Recipes, ledger, suppliers, POs | Stock movements, supplier FK |
| 4 People & CRM | Staff, customers, reservations | Thin CRM + reservations |
| 5 Customer experience | QR menu, loyalty | Future |
| 6 Hardening | Offline, hardware, security tests | Future |

---

## 10. Gap register (vs full vision)

| Domain | Status | Notes |
|--------|--------|-------|
| Auth (JWT) | Present | No Keycloak by design |
| Multi-branch | Missing | Deferred |
| POS | Partial → improving | Add items, cash session, refunds |
| KDS | Present | WS auth later |
| Menu | Partial | Modifiers/variants designed, not required for this pass |
| Recipes / costing | Present | Update API + UI |
| Inventory ledger | Improving | Append-only movements |
| Suppliers | Improving | First-class entity |
| Finance / GL | Missing | Payments + analytics only |
| Customers / loyalty | Thin CRM | Loyalty later |
| Reservations | Thin | Create/list/cancel/seat |
| Offline | Missing | Documented only |
| Customer portal | Missing | Documented only |

---

## 11. Future extensions (non-blocking)

1. Multi-branch: add `branchId` to operational tables; RLS optional.
2. Event bus: transactional outbox → Kafka when scale requires it.
3. Modifiers / variants on menu items and order lines.
4. Loyalty points and gift cards.
5. Local branch server + sync for offline multi-terminal.
6. Telebirr / Chapa / M-PESA adapters behind payment provider interface.
7. Amharic / Afaan Oromoo i18n and Ethiopian calendar display.

---

## 12. Deployment (indicative)

| Service | Local |
|---------|-------|
| API | `http://localhost:3001` |
| Web | `http://localhost:3002` |
| Postgres | `localhost:5432` / DB `restaurant` |

Production domains (proposed): `rms-api.qenenia.com`, staff app under `rms.qenenia.com`, future `pos` / `kitchen` / `menu` subdomains.
