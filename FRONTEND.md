# Frontend Integration Guide

Base URL: `http://localhost:3001`

All protected routes require:

```http
Authorization: Bearer <accessToken>
Content-Type: application/json
```

## Global response envelope

Successful responses are wrapped:

```json
{
  "success": true,
  "data": {},
  "message": "optional",
  "meta": {
    "page": 1,
    "limit": 50,
    "total": 120,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "timestamp": "2026-12-16T20:00:00.000Z",
  "path": "/orders"
}
```

`meta` is present on paginated list endpoints (`page`, `limit`, `search`, `sortBy`, `sortOrder` query params).

Errors:

```json
{
  "success": false,
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["email: must be an email"],
  "timestamp": "2026-12-16T20:00:00.000Z",
  "path": "/auth/login"
}
```


---

## Auth flow (recommended)

1. Seed or log in as admin/manager with `POST /auth/login`
2. Admin creates staff accounts with `POST /users`
3. Staff log in with `POST /auth/login`
4. Store `accessToken`
5. Attach it to every subsequent request
6. Use `user.role` + permission flags to gate UI

### Roles

| Role | Typical screens |
|------|-----------------|
| `owner` / `manager` | Everything |
| `cashier` | POS, payments |
| `waiter` | Tables, orders, KDS view |
| `chef` / `barista` | KDS |

### Permission flags

- `canAccessCashDrawer` — cash payments
- `canVoidOrders` — void line items
- `canViewSensitiveReports` — analytics / payroll-sensitive data

---

## Health

### `GET /health`

**Response `200`**

```json
{
  "status": "ok",
  "service": "restaurant-api",
  "timestamp": "2026-07-29T11:00:00.000Z"
}
```

---

## Auth

### `POST /auth/login`

Use the seeded admin on first boot:

```json
{
  "email": "admin@restaurant.local",
  "password": "<ADMIN_PASSWORD from .env>"
}
```

**Response `200`**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "8f1c2a3b-1111-2222-3333-444455556666",
    "name": "System Admin",
    "email": "admin@restaurant.local",
    "role": "owner",
    "canAccessCashDrawer": true,
    "canVoidOrders": true,
    "canViewSensitiveReports": true
  }
}
```

**Error `401`**

```json
{
  "statusCode": 401,
  "message": "Invalid credentials",
  "error": "Unauthorized"
}
```

### `POST /auth/change-password`

Requires JWT. Use this after first login (do not rely on `.env` password forever).

**Request**

```json
{
  "currentPassword": "password",
  "newPassword": "new-secure-password"
}
```

**Response `200`**

```json
{
  "message": "Password updated successfully"
}
```

---

## Users

### `POST /users`

Roles: `owner`, `manager`

Creates a staff account. This replaces public signup.

**Request**

```json
{
  "name": "Sara Waiter",
  "email": "sara@restaurant.local",
  "password": "secret123",
  "role": "waiter",
  "hourlyRate": 12
}
```

`role` optional values: `owner` | `manager` | `cashier` | `waiter` | `chef` | `barista`  
Default: `waiter`

**Response `201/200`**

```json
{
  "id": "8f1c2a3b-1111-2222-3333-444455556666",
  "name": "Sara Waiter",
  "email": "sara@restaurant.local",
  "role": "waiter",
  "hourlyRate": "12.00",
  "isActive": true,
  "canAccessCashDrawer": false,
  "canVoidOrders": false,
  "canViewSensitiveReports": false,
  "createdAt": "2026-07-29T10:00:00.000Z",
  "updatedAt": "2026-07-29T10:00:00.000Z"
}
```

Password hashes are never returned from user APIs.

### `GET /users`

Roles: `owner`, `manager`

**Response `200`**

```json
[
  {
    "id": "8f1c2a3b-1111-2222-3333-444455556666",
    "name": "Alex Manager",
    "email": "alex@restaurant.local",
    "role": "manager",
    "hourlyRate": "25.00",
    "isActive": true,
    "canAccessCashDrawer": true,
    "canVoidOrders": true,
    "canViewSensitiveReports": true,
    "createdAt": "2026-07-29T10:00:00.000Z"
  }
]
```

### `GET /users/:id`

Roles: `owner`, `manager`

**Response `200`**

```json
{
  "id": "8f1c2a3b-1111-2222-3333-444455556666",
  "name": "Alex Manager",
  "email": "alex@restaurant.local",
  "role": "manager",
  "hourlyRate": "25.00",
  "isActive": true,
  "canAccessCashDrawer": true,
  "canVoidOrders": true,
  "canViewSensitiveReports": true,
  "createdAt": "2026-07-29T10:00:00.000Z",
  "updatedAt": "2026-07-29T10:00:00.000Z"
}
```

### `PATCH /users/:id/permissions`

Roles: `owner`, `manager`

**Request**

```json
{
  "role": "cashier",
  "canAccessCashDrawer": true,
  "canVoidOrders": false,
  "canViewSensitiveReports": false,
  "isActive": true,
  "hourlyRate": 18
}
```

**Response `200`** — updated user object (same shape as `GET /users/:id`)

---

## Menu

### `POST /menu/categories`

Roles: `owner`, `manager`

**Request**

```json
{
  "name": "Mains",
  "sortOrder": 1
}
```

**Response `201/200`**

```json
{
  "id": "c1111111-1111-1111-1111-111111111111",
  "name": "Mains",
  "sortOrder": 1,
  "isActive": true,
  "createdAt": "2026-07-29T10:05:00.000Z",
  "updatedAt": "2026-07-29T10:05:00.000Z"
}
```

### `GET /menu/categories`

**Response `200`**

```json
[
  {
    "id": "c1111111-1111-1111-1111-111111111111",
    "name": "Mains",
    "sortOrder": 1,
    "isActive": true,
    "items": [
      {
        "id": "m1111111-1111-1111-1111-111111111111",
        "name": "Grilled Chicken",
        "description": "Herb marinade",
        "price": "14.50",
        "prepStation": "grill",
        "isAvailable": true,
        "prepTimeMinutes": 18,
        "categoryId": "c1111111-1111-1111-1111-111111111111"
      }
    ],
    "createdAt": "2026-07-29T10:05:00.000Z",
    "updatedAt": "2026-07-29T10:05:00.000Z"
  }
]
```

### `POST /menu/items`

Roles: `owner`, `manager`

**Request**

```json
{
  "name": "Grilled Chicken",
  "description": "Herb marinade",
  "price": 14.5,
  "categoryId": "c1111111-1111-1111-1111-111111111111",
  "prepStation": "grill",
  "prepTimeMinutes": 18,
  "isAvailable": true
}
```

`prepStation`: `grill` | `pantry` | `fryer` | `bar` | `dessert` | `general`

**Response `201/200`**

```json
{
  "id": "m1111111-1111-1111-1111-111111111111",
  "name": "Grilled Chicken",
  "description": "Herb marinade",
  "price": 14.5,
  "prepStation": "grill",
  "isAvailable": true,
  "prepTimeMinutes": 18,
  "categoryId": "c1111111-1111-1111-1111-111111111111",
  "createdAt": "2026-07-29T10:06:00.000Z",
  "updatedAt": "2026-07-29T10:06:00.000Z"
}
```

### `GET /menu/items`

**Response `200`**

```json
[
  {
    "id": "m1111111-1111-1111-1111-111111111111",
    "name": "Grilled Chicken",
    "description": "Herb marinade",
    "price": "14.50",
    "prepStation": "grill",
    "isAvailable": true,
    "prepTimeMinutes": 18,
    "categoryId": "c1111111-1111-1111-1111-111111111111",
    "category": {
      "id": "c1111111-1111-1111-1111-111111111111",
      "name": "Mains"
    },
    "createdAt": "2026-07-29T10:06:00.000Z",
    "updatedAt": "2026-07-29T10:06:00.000Z"
  }
]
```

### `GET /menu/items/:id`

**Response `200`** — single menu item (same shape as list item)

### `PATCH /menu/items/:id`

Roles: `owner`, `manager`

**Request**

```json
{
  "price": 15.0,
  "isAvailable": false
}
```

**Response `200`** — updated menu item

### `DELETE /menu/items/:id`

Roles: `owner`, `manager`

**Response `200`**

```json
{
  "deleted": true
}
```

---

## Tables (Floor Plan / POS)

### `POST /tables`

Roles: `owner`, `manager`

**Request**

```json
{
  "name": "T1",
  "capacity": 4,
  "floorX": 120,
  "floorY": 80,
  "floorWidth": 90,
  "floorHeight": 90,
  "floorSection": 1
}
```

**Response `201/200`**

```json
{
  "id": "t1111111-1111-1111-1111-111111111111",
  "name": "T1",
  "capacity": 4,
  "status": "available",
  "floorX": 120,
  "floorY": 80,
  "floorWidth": 90,
  "floorHeight": 90,
  "floorSection": 1,
  "createdAt": "2026-07-29T10:10:00.000Z",
  "updatedAt": "2026-07-29T10:10:00.000Z"
}
```

### `GET /tables`

**Response `200`**

```json
[
  {
    "id": "t1111111-1111-1111-1111-111111111111",
    "name": "T1",
    "capacity": 4,
    "status": "available",
    "floorX": 120,
    "floorY": 80,
    "floorWidth": 90,
    "floorHeight": 90,
    "floorSection": 1,
    "createdAt": "2026-07-29T10:10:00.000Z",
    "updatedAt": "2026-07-29T10:10:00.000Z"
  }
]
```

### `GET /tables/floor-plan`

Use this for the floor-plan canvas.

**Response `200`**

```json
[
  {
    "id": "t1111111-1111-1111-1111-111111111111",
    "name": "T1",
    "capacity": 4,
    "status": "occupied",
    "floorX": 120,
    "floorY": 80,
    "floorWidth": 90,
    "floorHeight": 90,
    "floorSection": 1
  }
]
```

Status values: `available` | `occupied` | `reserved` | `dirty`

### `PATCH /tables/:id/status`

**Request**

```json
{
  "status": "dirty"
}
```

**Response `200`** — updated table

### `PATCH /tables/:id/floor-plan`

Roles: `owner`, `manager`

**Request**

```json
{
  "floorX": 200,
  "floorY": 140,
  "floorSection": 2
}
```

**Response `200`** — updated table

---

## Orders (POS)

### `POST /orders`

**Request (dine-in)**

```json
{
  "type": "dine_in",
  "tableId": "t1111111-1111-1111-1111-111111111111",
  "notes": "No onions",
  "discountPercent": 0,
  "items": [
    {
      "menuItemId": "m1111111-1111-1111-1111-111111111111",
      "quantity": 2,
      "notes": "Medium rare"
    }
  ]
}
```

`type`: `dine_in` | `takeaway` | `online` | `delivery`

For `delivery`, include `customerName`, `customerPhone`, `deliveryAddress`.

**Response `201/200`**

```json
{
  "id": "o1111111-1111-1111-1111-111111111111",
  "orderNumber": "ORD-1234567890",
  "type": "dine_in",
  "status": "pending",
  "tableId": "t1111111-1111-1111-1111-111111111111",
  "serverId": "8f1c2a3b-1111-2222-3333-444455556666",
  "customerName": null,
  "customerPhone": null,
  "deliveryAddress": null,
  "notes": "No onions",
  "subtotal": 29,
  "discountAmount": 0,
  "discountPercent": 0,
  "taxAmount": 2.9,
  "total": 31.9,
  "sentToKitchenAt": null,
  "completedAt": null,
  "items": [
    {
      "id": "oi111111-1111-1111-1111-111111111111",
      "orderId": "o1111111-1111-1111-1111-111111111111",
      "menuItemId": "m1111111-1111-1111-1111-111111111111",
      "name": "Grilled Chicken",
      "quantity": 2,
      "unitPrice": 14.5,
      "lineTotal": 29,
      "prepStation": "grill",
      "status": "queued",
      "notes": "Medium rare",
      "startedAt": null,
      "readyAt": null
    }
  ],
  "table": {
    "id": "t1111111-1111-1111-1111-111111111111",
    "name": "T1",
    "status": "occupied"
  },
  "payments": [],
  "createdAt": "2026-07-29T10:20:00.000Z",
  "updatedAt": "2026-07-29T10:20:00.000Z"
}
```

Tax is currently **10%** of (subtotal − discount).

### `GET /orders`

Optional query: `?status=preparing`

**Response `200`** — array of orders (same shape as above)

### `GET /orders/:id`

**Response `200`** — single order

### `POST /orders/:id/send-to-kitchen`

**Response `200`**

```json
{
  "id": "o1111111-1111-1111-1111-111111111111",
  "status": "preparing",
  "sentToKitchenAt": "2026-07-29T10:21:00.000Z",
  "items": []
}
```

(Full order object is returned; abbreviated here.)

### `PATCH /orders/:id/status`

**Request**

```json
{
  "status": "ready"
}
```

Status values: `pending` | `confirmed` | `preparing` | `ready` | `served` | `completed` | `cancelled`

**Response `200`** — updated order

When status becomes `completed`, inventory is deducted and the table (if any) becomes `dirty`.

### `PATCH /orders/:id/discount`

Roles: `owner`, `manager`, `cashier`

**Request**

```json
{
  "discountPercent": 10
}
```

or

```json
{
  "discountAmount": 5
}
```

**Response `200`** — order with recalculated `taxAmount` / `total`

### `POST /orders/:id/items/:itemId/void`

Requires `canVoidOrders: true`

**Response `200`** — order with voided item (`status: "voided"`, `lineTotal: 0`) and recalculated totals

**Error `403`**

```json
{
  "statusCode": 403,
  "message": "You cannot void order items",
  "error": "Forbidden"
}
```

---

## Payments

### `POST /payments`

Supports split tender. Cash requires `canAccessCashDrawer: true`.

**Request**

```json
{
  "orderId": "o1111111-1111-1111-1111-111111111111",
  "splits": [
    {
      "method": "card",
      "amount": 20,
      "tipAmount": 2,
      "cardLast4": "4242"
    },
    {
      "method": "cash",
      "amount": 11.9
    }
  ]
}
```

`method`: `cash` | `card` | `mobile_wallet` | `split`

For wallet:

```json
{
  "method": "mobile_wallet",
  "amount": 31.9,
  "walletProvider": "apple_pay"
}
```

**Response `200`**

```json
{
  "payments": [
    {
      "id": "p1111111-1111-1111-1111-111111111111",
      "orderId": "o1111111-1111-1111-1111-111111111111",
      "method": "card",
      "status": "completed",
      "amount": 20,
      "tipAmount": 2,
      "externalReference": "CARD-1722250000000",
      "cardLast4": "4242",
      "walletProvider": null,
      "processedById": "8f1c2a3b-1111-2222-3333-444455556666",
      "failureReason": null,
      "createdAt": "2026-07-29T10:30:00.000Z"
    },
    {
      "id": "p2222222-2222-2222-2222-222222222222",
      "orderId": "o1111111-1111-1111-1111-111111111111",
      "method": "cash",
      "status": "completed",
      "amount": 11.9,
      "tipAmount": 0,
      "externalReference": "CASH-1722250000001",
      "cardLast4": null,
      "walletProvider": null,
      "processedById": "8f1c2a3b-1111-2222-3333-444455556666",
      "failureReason": null,
      "createdAt": "2026-07-29T10:30:01.000Z"
    }
  ],
  "remaining": 0,
  "order": {
    "id": "o1111111-1111-1111-1111-111111111111",
    "status": "completed",
    "total": 31.9
  }
}
```

When `remaining` reaches `0`, order is auto-marked `completed`.

### `GET /payments/order/:orderId`

**Response `200`**

```json
[
  {
    "id": "p1111111-1111-1111-1111-111111111111",
    "orderId": "o1111111-1111-1111-1111-111111111111",
    "method": "card",
    "status": "completed",
    "amount": "20.00",
    "tipAmount": "2.00",
    "externalReference": "CARD-1722250000000",
    "cardLast4": "4242",
    "walletProvider": null,
    "processedById": "8f1c2a3b-1111-2222-3333-444455556666",
    "failureReason": null,
    "createdAt": "2026-07-29T10:30:00.000Z"
  }
]
```

---

## Kitchen Display (KDS)

### `GET /kds/tickets`

Optional: `?station=grill`

**Response `200`**

```json
[
  {
    "orderId": "o1111111-1111-1111-1111-111111111111",
    "orderNumber": "ORD-1234567890",
    "type": "dine_in",
    "table": {
      "id": "t1111111-1111-1111-1111-111111111111",
      "name": "T1"
    },
    "sentToKitchenAt": "2026-07-29T10:21:00.000Z",
    "elapsedSeconds": 185,
    "items": [
      {
        "id": "oi111111-1111-1111-1111-111111111111",
        "name": "Grilled Chicken",
        "quantity": 2,
        "notes": "Medium rare",
        "prepStation": "grill",
        "status": "queued",
        "startedAt": null,
        "readyAt": null
      }
    ]
  }
]
```

### `PATCH /kds/items/:itemId`

**Request**

```json
{
  "status": "preparing"
}
```

Item status: `queued` | `preparing` | `ready` | `served` | `voided`

**Response `200`**

```json
{
  "id": "oi111111-1111-1111-1111-111111111111",
  "status": "preparing",
  "startedAt": "2026-07-29T10:22:00.000Z",
  "readyAt": null
}
```

When all active items are `ready`/`served`, the parent order becomes `ready`.

### WebSocket: `/kds`

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3001/kds');

socket.on('connected', (payload) => {
  console.log(payload); // { message: "KDS connected" }
});

socket.on('tickets', (tickets) => {
  // Same shape as GET /kds/tickets
  setTickets(tickets);
});
```

---

## Inventory

### `POST /inventory/ingredients`

Roles: `owner`, `manager`

**Request**

```json
{
  "name": "Chicken Breast",
  "unit": "kg",
  "quantityOnHand": 20,
  "reorderThreshold": 5,
  "reorderQuantity": 15,
  "unitCost": 8.5,
  "supplierName": "Fresh Farms"
}
```

**Response `201/200`**

```json
{
  "id": "i1111111-1111-1111-1111-111111111111",
  "name": "Chicken Breast",
  "unit": "kg",
  "quantityOnHand": 20,
  "reorderThreshold": 5,
  "reorderQuantity": 15,
  "unitCost": 8.5,
  "supplierName": "Fresh Farms",
  "createdAt": "2026-07-29T10:40:00.000Z",
  "updatedAt": "2026-07-29T10:40:00.000Z"
}
```

### `GET /inventory/ingredients`

**Response `200`** — array of ingredients

### `PATCH /inventory/ingredients/:id/stock`

**Request**

```json
{
  "quantityDelta": -2.5,
  "unitCost": 8.75
}
```

**Response `200`** — updated ingredient

### `GET /inventory/alerts/low-stock`

**Response `200`**

```json
[
  {
    "id": "i1111111-1111-1111-1111-111111111111",
    "name": "Chicken Breast",
    "unit": "kg",
    "quantityOnHand": "4.000",
    "reorderThreshold": "5.000",
    "reorderQuantity": "15.000",
    "unitCost": "8.5000",
    "supplierName": "Fresh Farms"
  }
]
```

### `POST /inventory/purchase-orders`

**Request**

```json
{
  "supplierName": "Fresh Farms",
  "items": [
    {
      "ingredientId": "i1111111-1111-1111-1111-111111111111",
      "quantity": 15,
      "unitCost": 8.5
    }
  ]
}
```

**Response `201/200`**

```json
{
  "id": "po111111-1111-1111-1111-111111111111",
  "poNumber": "PO-1722251111111",
  "status": "draft",
  "supplierName": "Fresh Farms",
  "totalCost": 127.5,
  "createdById": "8f1c2a3b-1111-2222-3333-444455556666",
  "items": [
    {
      "id": "poi11111-1111-1111-1111-111111111111",
      "ingredientId": "i1111111-1111-1111-1111-111111111111",
      "quantity": 15,
      "unitCost": 8.5,
      "lineTotal": 127.5
    }
  ],
  "createdAt": "2026-07-29T10:45:00.000Z",
  "updatedAt": "2026-07-29T10:45:00.000Z"
}
```

### `POST /inventory/purchase-orders/from-low-stock`

Auto-builds a draft PO from low-stock ingredients.

**Response `200`** — purchase order object, or:

```json
{
  "created": false,
  "message": "No low-stock ingredients"
}
```

### `GET /inventory/purchase-orders`

**Response `200`** — array of POs with `items` + `items.ingredient`

### `POST /inventory/purchase-orders/:id/send`

**Response `200`** — PO with `status: "sent"`

### `POST /inventory/purchase-orders/:id/receive`

Increments stock and sets `status: "received"`.

**Response `200`** — updated PO

PO status values: `draft` | `sent` | `received` | `cancelled`

---

## Recipes

### `POST /recipes`

Roles: `owner`, `manager`, `chef`

**Request**

```json
{
  "menuItemId": "m1111111-1111-1111-1111-111111111111",
  "instructions": "Grill 8 minutes per side",
  "portionYield": 1,
  "ingredients": [
    {
      "ingredientId": "i1111111-1111-1111-1111-111111111111",
      "quantity": 0.25
    }
  ]
}
```

**Response `201/200`**

```json
{
  "id": "r1111111-1111-1111-1111-111111111111",
  "menuItemId": "m1111111-1111-1111-1111-111111111111",
  "instructions": "Grill 8 minutes per side",
  "portionYield": 1,
  "ingredients": [
    {
      "id": "ri111111-1111-1111-1111-111111111111",
      "recipeId": "r1111111-1111-1111-1111-111111111111",
      "ingredientId": "i1111111-1111-1111-1111-111111111111",
      "quantity": 0.25
    }
  ],
  "createdAt": "2026-07-29T10:50:00.000Z",
  "updatedAt": "2026-07-29T10:50:00.000Z"
}
```

### `GET /recipes`

**Response `200`** — recipes with `menuItem` + `ingredients.ingredient`

### `GET /recipes/:id`

**Response `200`** — single recipe

### `GET /recipes/:id/costing`

**Response `200`**

```json
{
  "recipeId": "r1111111-1111-1111-1111-111111111111",
  "menuItem": "Grilled Chicken",
  "menuPrice": 14.5,
  "foodCost": 2.125,
  "foodCostPercent": 14.66,
  "ingredients": [
    {
      "name": "Chicken Breast",
      "quantity": 0.25,
      "unit": "kg",
      "unitCost": 8.5,
      "lineCost": 2.125
    }
  ]
}
```

---

## Staff

### `POST /staff/shifts`

Roles: `owner`, `manager`

**Request**

```json
{
  "employeeId": "8f1c2a3b-1111-2222-3333-444455556666",
  "startTime": "2026-07-29T16:00:00.000Z",
  "endTime": "2026-07-29T23:00:00.000Z",
  "roleOverride": "cashier",
  "notes": "Dinner rush"
}
```

**Response `201/200`**

```json
{
  "id": "s1111111-1111-1111-1111-111111111111",
  "employeeId": "8f1c2a3b-1111-2222-3333-444455556666",
  "startTime": "2026-07-29T16:00:00.000Z",
  "endTime": "2026-07-29T23:00:00.000Z",
  "roleOverride": "cashier",
  "notes": "Dinner rush",
  "createdAt": "2026-07-29T11:00:00.000Z",
  "updatedAt": "2026-07-29T11:00:00.000Z"
}
```

### `GET /staff/shifts`

Optional: `?from=2026-07-29T00:00:00.000Z&to=2026-07-30T00:00:00.000Z`

**Response `200`** — shifts with nested `employee`

### `POST /staff/attendance/clock-in`

**Request**

```json
{
  "employeeId": "8f1c2a3b-1111-2222-3333-444455556666"
}
```

**Response `201/200`**

```json
{
  "id": "a1111111-1111-1111-1111-111111111111",
  "employeeId": "8f1c2a3b-1111-2222-3333-444455556666",
  "clockIn": "2026-07-29T16:02:00.000Z",
  "clockOut": null,
  "hoursWorked": null,
  "createdAt": "2026-07-29T16:02:00.000Z"
}
```

### `POST /staff/attendance/clock-out`

**Request**

```json
{
  "attendanceId": "a1111111-1111-1111-1111-111111111111"
}
```

**Response `200`**

```json
{
  "id": "a1111111-1111-1111-1111-111111111111",
  "employeeId": "8f1c2a3b-1111-2222-3333-444455556666",
  "clockIn": "2026-07-29T16:02:00.000Z",
  "clockOut": "2026-07-29T23:05:00.000Z",
  "hoursWorked": 7.05,
  "createdAt": "2026-07-29T16:02:00.000Z"
}
```

### `GET /staff/attendance`

Roles: `owner`, `manager`  
Optional: `?employeeId=<uuid>`

**Response `200`** — attendance records with `employee`

### `GET /staff/payroll?from=...&to=...`

Roles: `owner`, `manager`

**Response `200`**

```json
{
  "from": "2026-07-01T00:00:00.000Z",
  "to": "2026-07-31T23:59:59.000Z",
  "employees": [
    {
      "employeeId": "8f1c2a3b-1111-2222-3333-444455556666",
      "name": "Alex Manager",
      "hourlyRate": 25,
      "hoursWorked": 120.5,
      "grossPay": 3012.5
    }
  ],
  "totalGrossPay": 3012.5
}
```

---

## Analytics

### `GET /analytics/dashboard?from=...&to=...`

Roles: `owner`, `manager`  
Requires `canViewSensitiveReports: true`

If `from` / `to` omitted: today 00:00 → now.

**Response `200`**

```json
{
  "from": "2026-07-29T00:00:00.000Z",
  "to": "2026-07-29T23:59:59.000Z",
  "dailyRevenue": 1240.5,
  "completedOrders": 48,
  "averageTicket": 25.84,
  "estimatedFoodCost": 312.2,
  "profit": 928.3,
  "profitMargin": 74.83,
  "peakHours": [
    { "hour": 19, "orders": 12, "revenue": 340.5 },
    { "hour": 20, "orders": 10, "revenue": 290.0 },
    { "hour": 13, "orders": 8, "revenue": 180.25 },
    { "hour": 18, "orders": 7, "revenue": 160.0 },
    { "hour": 12, "orders": 6, "revenue": 145.75 }
  ],
  "topMenuItems": [
    {
      "name": "Grilled Chicken",
      "quantity": 36,
      "revenue": 522
    }
  ]
}
```

**Error `403`**

```json
{
  "statusCode": 403,
  "message": "Sensitive reports restricted",
  "error": "Forbidden"
}
```

---

## Suggested frontend screens

| Screen | APIs |
|--------|------|
| Login | `/auth/login` |
| Floor plan / tables | `/tables/floor-plan`, `/tables/:id/status`, create + floor-plan edit |
| POS order entry | `/menu/categories`, `/orders`, `/orders/:id/send-to-kitchen`, `/orders/:id/items` |
| Checkout | `/payments`, `/orders/:id/discount`, `/cash/sessions` |
| KDS | `/kds/tickets` + WS `/kds` |
| Menu admin | `/menu/categories`, `/menu/items` |
| Inventory | `/inventory/*`, `/inventory/movements`, `/suppliers` |
| Recipe costing | `/recipes`, `/recipes/:id/costing` |
| Customers | `/customers` |
| Reservations | `/reservations` |
| Settings | `/settings` |
| Staff schedule | `/staff/shifts`, `/staff/attendance/*` |
| Dashboard | `/analytics/dashboard` |

---

## Settings

### `GET /settings`

**Response `200`**

```json
{
  "id": "s1111111-1111-1111-1111-111111111111",
  "restaurantName": "Qenenia Restaurant",
  "currency": "ETB",
  "taxRatePercent": "15.00",
  "serviceChargePercent": "0.00",
  "receiptFooter": "Thank you for dining with us"
}
```

### `PATCH /settings`

Roles: `owner`, `manager`

```json
{
  "taxRatePercent": 15,
  "serviceChargePercent": 10,
  "currency": "ETB",
  "restaurantName": "Qenenia Restaurant"
}
```

Tax and service charge are applied when creating or recalculating orders.

---

## Cash sessions

### `GET /cash/sessions/current`

Returns the open session or `null`.

### `POST /cash/sessions/open`

Requires `canAccessCashDrawer`.

```json
{ "openingFloat": 100 }
```

### `POST /cash/sessions/close`

```json
{ "closingCash": 450 }
```

Returns `expectedCash` and `variance`. Cash payments require an open session.

---

## Order extensions

Orders now include:

- `paymentStatus`: `unpaid` | `partially_paid` | `paid` | `refunded`
- `inventoryStatus`: `pending` | `consumed` | `released`
- `serviceChargeAmount`

### `POST /orders/:id/items`

```json
{ "menuItemId": "...", "quantity": 1, "notes": "No onion" }
```

### `DELETE /orders/:id/items/:itemId`

Only queued items can be removed (void kitchen items instead).

### `POST /payments/:id/refund`

Roles: `owner`, `manager` with `canVoidOrders`.

```json
{ "amount": 10, "reason": "Customer complaint" }
```

---

## Suppliers

### `GET /suppliers` · `POST /suppliers` · `PATCH /suppliers/:id`

```json
{
  "name": "Fresh Farms",
  "contactName": "Abebe",
  "phone": "+251911000001"
}
```

Purchase orders accept optional `supplierId`. Ingredients may link via `supplierId`.

### `GET /inventory/movements?ingredientId=`

Append-only stock ledger (`adjustment`, `purchase_receipt`, `sale_consumption`, …).

---

## Customers & reservations

### `GET /customers?search=` · `POST /customers` · `PATCH /customers/:id`

### `POST /reservations`

```json
{
  "guestName": "Lidya",
  "partySize": 4,
  "reservedAt": "2026-12-20T19:00:00.000Z",
  "tableId": "t1111111-1111-1111-1111-111111111111"
}
```

### `POST /reservations/:id/seat` · `POST /reservations/:id/cancel`

Seating marks the table `occupied`; cancel returns it to `available`.

---

## Recipes update

### `PATCH /recipes/:id`

```json
{
  "instructions": "Updated steps",
  "ingredients": [{ "ingredientId": "...", "quantity": 0.2 }]
}
```

---

## Notes for UI

1. Decimal fields may arrive as **strings** from Postgres (`"14.50"`). Coerce with `Number(value)` in the client.
2. Create a dine-in order only after selecting a table; backend rejects dine-in without `tableId`.
3. Poll `/kds/tickets` every few seconds **or** prefer the WebSocket `tickets` event.
4. Hide cash tender if `!user.canAccessCashDrawer`. Open a cash session before cash payments.
5. Hide void / analytics if the matching permission flag is false.
6. Prefer `order.paymentStatus` for checkout UI rather than only `order.status`.
