# Wens Force — Bookings API

> **Base URL:** `http://localhost:3000/api/v1`  
> **Route prefix:** `/bookings`  
> **Auth:** `Authorization: Bearer <access_token>` and `entity_type` `client`, except the webhook

Success responses use `{ "success": true, "message": "Success", ...payload }`. Create uses `"message": "Created successfully"` and status `201`.

`amount` is an integer in whole INR (rupees).

Wishlist checkout is not this router. `POST /wishlist/checkout` creates one pending booking per open line under one payment. See [wishlist.md](./wishlist.md).

---

## POST `/bookings`

Create a pending booking.

```json
{
  "entity_type": "bodyguard",
  "entity_id": "bg_123",
  "currency": "INR",
  "amount": 5000,
  "hours": 8,
  "booking_start": "2026-10-22T10:00:00.000Z",
  "booking_end": "2026-10-22T18:00:00.000Z"
}
```

| Field | Rules |
|-------|--------|
| `entity_type` | `bodyguard` or `security_guard` |
| `entity_id` | required string |
| `currency` | 3 letters, default `INR` |
| `amount` | positive integer, whole INR |
| `hours` | optional positive integer |
| `booking_start`, `booking_end` | optional; end must be after start |
| `first_name`, `last_name` | required, 1–80 characters. Saved on the client when the access token does not already include both names and the profile names are still empty |
| `days` | whole number 1–90, default `1`. `amount` is the per-day charge (car price comes from the package). The payment collected is the advance: `round(per-day × days × booking_percentage / 100)` from the `utility` row `booking_percentage`. Booking `amount` stores that advance. |

---

## GET `/bookings/advance-rate`

Public. No auth.

**Response `200`:** `{ "booking_percentage": 30 }`

**Response `201`:** `{ "booking": { ... } }`

---

## GET `/bookings`

## GET `/bookings/client`

Both list the logged-in client's bookings. Same query and same handler result.

| Query | Default | Rules |
|-------|---------|--------|
| `page` | `1` | integer ≥ 1 |
| `limit` | `6` | integer 1–50 |
| `search` | | optional string; empty or `all` is ignored |
| `entity_type` | | optional; unknown values return an empty page |
| `status` | | `pending`, `confirmed`, `in_progress`, `completed`, `cancelled` |
| `payment_status` | | `pending`, `paid`, `failed`, `refunded` |

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "bookings": [],
  "page": 1,
  "pageSize": 6,
  "total": 0,
  "pageCount": 1
}
```

---

## GET `/bookings/:bookingId`

**Response `200`:** `{ "booking": { ... } }`

`404` if missing. `403` if the booking belongs to another client.

---

## POST `/bookings/:bookingId/cancel`

Cancels a booking whose `status` is `pending`.

**Response `200`:** `{ "booking": { ... } }` with `status` `cancelled`.

`409` if the booking is not pending.

---

## GET `/bookings/:bookingId/checkout`

Creates or reuses a Cashfree payment session. The booking must be `pending`. A stored session is reused until `order_expires_at`.

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "cashfreeOrderId": "cf_...",
  "paymentSessionId": "session_...",
  "amount": 5000,
  "currency": "INR",
  "environment": "sandbox"
}
```

`environment` is `production` when `CASHFREE_ENV` is `production`.

---

## POST `/bookings/:bookingId/payment-session`

```json
{ "payment_session_id": "session_..." }
```

**Response `200`:** `{ "message": "Payment session ID saved successfully" }` inside the success envelope.

---

## GET `/bookings/orders/:orderId/verify`

`orderId` is the booking's `cashfree_order_id`.

**Response `200`** includes `bookingId`, `status`, `paymentStatus`, `amount`, `currency`, `entityType`, `entityId`, `hours`, `bookingStart`, `bookingEnd`, `cashfreeOrderId`, and `bookings`. `amount` is the whole payment. `bookings` is every line on that payment: `id`, `status`, `entityType`, `entityId`, `amount`, `hours`, `km`, `pickupAddress`, `dropAddress`, `location`, `notes`, `packageKey`, `name`, `label`, `bookingStart`, `bookingEnd`. A wishlist checkout returns one object per product. A pending order checked as Cashfree `PAID` becomes `paymentStatus` `paid` and each line `status` `confirmed`. `EXPIRED` or `TERMINATED` becomes `failed` and `cancelled`.

---

## POST `/bookings/webhook`

Registered in `app.js` **before** JSON body parsing, with the raw body. No client auth. Cashfree sends:

| Header | |
|--------|--|
| `x-webhook-signature` | signature |
| `x-webhook-timestamp` | timestamp |

**Response `200`:** `{ "success": true, "message": "Success" }`
