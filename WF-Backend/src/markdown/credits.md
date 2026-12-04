# Wens Force — Credits API

> **Base URL:** `http://localhost:3000/api/v1`  
> **Route prefix:** `/credits`  
> **Auth:** `Authorization: Bearer <access_token>` and `entity_type` `client`

`GET /credits/price` is public. The webhook has no client auth.

Success responses use `{ "success": true, "message": "Success", ...payload }`.

One credit costs `CREDIT_PRICE` INR. Purchase amounts are stored in paise. Minimum purchase is **5** credits. Browse page 2+ costs **1** credit. Profile unlock cost is the bodyguard's `credit` field. An active unlock is not charged again. After `unlocked_profiles.expires_at` (`UNLOCK_EXPIRY_HOURS`, default 48), the next unlock charges again. See [bodyguards.md](./bodyguards.md).

---

## GET `/credits/price`

No auth.

**Response `200`:** `{ "price_inr": 10 }`

---

## GET `/credits`

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "credit": { "client_id": "cl_123", "credits": 12 }
}
```

`404` if the client has no wallet row.

---

## PUT `/credits`

Spend credits. The server decides the amount. Do not send a `credits` field.

Profile unlock:

```json
{
  "type": "profile_unlock",
  "product": "bodyguard",
  "entity_type": "bodyguard",
  "entity_id": "bg_123",
  "category": "event"
}
```

`category` is optional: `event` or `permanent`.

Browse pagination (page must be ≥ 2):

```json
{
  "type": "browse_pagination",
  "product": "bodyguard",
  "page": 2,
  "category": "event"
}
```

`product` is `bodyguard`, `car`, or `security_guard`.

**Response `200`:**

```json
{
  "credit": {
    "client_id": "cl_123",
    "credits": 11,
    "credits_spent": 1
  }
}
```

---

## POST `/credits/purchase`

```json
{ "credits": 5 }
```

Creates a pending Cashfree purchase. Credits are added when payment is verified or the webhook succeeds.

**Response `200`:**

```json
{
  "purchase": {
    "id": "ch_...",
    "client_id": "cl_123",
    "credits": 5,
    "amount_paise": 5000,
    "cashfree_order_id": "cf_ch_...",
    "payment_status": "pending"
  }
}
```

---

## GET `/credits/:purchaseId/checkout`

**Response `200`:** `purchaseId`, `cashfreeOrderId`, `paymentSessionId`, `amount` (paise), `currency` (`INR`), `environment` (`sandbox` or `production`).

`400` if the purchase is not pending payment.

---

## POST `/credits/:purchaseId/payment-session`

```json
{ "payment_session_id": "session_..." }
```

**Response `200`:** message `Payment session ID saved successfully`.

---

## GET `/credits/orders/:orderId/verify`

`orderId` is the purchase `cashfree_order_id`.

**Response `200`:** `purchaseId`, `credits`, `amountPaise`, `paymentStatus`, `cashfreeOrderId`, `balanceAfter`. A pending order is checked with Cashfree and marked `paid` or `failed` when that order is `PAID`, `EXPIRED`, or `TERMINATED`.

---

## GET `/credits/history`

**Response `200`:** `{ "history": [ ... ] }` — ledger rows for the client.

---

## POST `/credits/webhook`

Registered in `app.js` with the raw body, before `express.json()`.

| Header | |
|--------|--|
| `x-webhook-signature` | signature |
| `x-webhook-timestamp` | timestamp |

**Response `200`:** `{ "success": true, "message": "Success" }`
