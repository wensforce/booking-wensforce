# Wens Force — Wishlist API

> **Base URL:** `http://localhost:3000/api/v1`  
> **Route prefix:** `/wishlist`  
> **Auth:** `Authorization: Bearer <access_token>` and `entity_type` `client`

Success responses use `{ "success": true, "message": "Success", ...payload }`. Add uses `"message": "Created successfully"` and status `201`.

One wishlist per client. `GET /wishlist` returns only lines with `checked_out: false`. A line stays on the wishlist until its booking payment is confirmed. Quantity is always `1`. There is no per-line checkout and no quantity update route.

`unit_price` and checkout `amount` are whole INR (rupees).

---

## GET `/wishlist`

The signed-in client's open lines. `wishlist_id` is `null` and `items` is `[]` when they have no wishlist yet.

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "wishlist_id": "wl_123",
  "items": []
}
```

Each item includes `id`, `wishlist_id`, `product_type`, `product_id`, `category_id`, `sub_category_id`, `type`, `quantity`, `unit_price`, `hours`, `km`, `booking_start`, `booking_end`, `location`, `pickup_address`, `drop_address`, `notes`, `options`, `snapshot`, `checked_out`, `created_at`.

`product_type` and `product_id` are the booking entity type and entity id. A car line stores `product_type` `car` and `product_id` as the car id. A bodyguard line stores `product_type` `bodyguard` and `product_id` as the bodyguard id.

`options` and `snapshot` are built for the response. They are not stored. A car line sets `options.car_id`, `options.package_key`, and `options.package_label`. `snapshot.name` is the car name.

`snapshot` is `{ "name", "image_key", "label" }`. For a bodyguard line, `snapshot.name` and `options.bodyguard_name` are the profile codename.

---

## POST `/wishlist/items`

Adds one catalog product. `product_type` is copied from the product slug and must not be sent.

```json
{
  "product_id": "prod_bodyguard",
  "category_id": "cat_event",
  "sub_category_id": "sub_armed",
  "type": "paid",
  "unit_price": 5000,
  "hours": 8,
  "booking_start": "2026-11-04T10:00:00.000Z",
  "booking_end": "2026-11-04T18:00:00.000Z",
  "location": "Andheri, Mumbai",
  "notes": "Gate 2",
  "options": {
    "bodyguard_id": "bg_123",
    "bodyguard_name": "RK-MUM-421-7890",
    "package": "8h",
    "package_label": "8 hours"
  }
}
```

| Field | Rules |
|-------|--------|
| `product_id` | required. For a car this is the car id. For a bodyguard catalog line this is the product id, unless `options.bodyguard_id` is sent, which is stored instead |
| `category_id` | optional; must belong to that product |
| `sub_category_id` | optional; requires `category_id` and must belong to that category |
| `type` | optional string, max 30 |
| `unit_price` | optional non-negative integer, whole rupees |
| `hours` | optional positive integer. Required for a car, together with `km` |
| `km` | optional positive integer. Required for a car. The server matches `${hours}hr_${km}km` on `Car.pricing` |
| `booking_start`, `booking_end` | required; end must be after start |
| `location` | required unless `pickup_address` is sent, max 255. A car line stores the pickup here, shortened to 255 characters |
| `pickup_address`, `drop_address` | required for a car, 3–500 characters |
| `notes` | optional, max 500 |
| `options` | optional object. `bodyguard_id` is stored as `product_id` with `product_type` `bodyguard`. `bodyguard_name` in the response is that profile's codename |

A car line uses product slug `car-booking`:

```json
{
  "product_id": "car_123",
  "category_id": "cat_luxury",
  "sub_category_id": "sub_sedan",
  "hours": 8,
  "km": 80,
  "pickup_address": "Bandra West, Mumbai",
  "drop_address": "Airport Terminal 2, Mumbai",
  "booking_start": "2026-11-24T04:30:00.000Z",
  "booking_end": "2026-11-24T12:30:00.000Z"
}
```

The stored `unit_price` is the client price on `Car.pricing` for `8hr_80km`. Checkout creates a car booking with the same package, pickup, and drop. The server prices the booking again from `Car.pricing`. `package_key` is not stored.

**Response `201`:** `{ "item": { ... } }`

`409` if that product, or that `options.bodyguard_id`, is already an open line. `404` if the product, category, or sub-category is missing or inactive.

---

## DELETE `/wishlist/items/:itemId`

Removes one open line owned by the signed-in client.

**Response `200`:** `{ "item_id": "item_123" }`

`404` if the line is missing or belongs to another client.

---

## POST `/wishlist/checkout`

Checks out every open line in one payment. There is no `POST /wishlist/items/:itemId/checkout`.

Bookable lines use `product_type` `bodyguard` or `car`, and `product_id` is that bodyguard or car. A car line also needs the package, pickup, and drop. A bodyguard amount is `unit_price * quantity` and must be a positive integer. A car amount is read again from `Car.pricing`. Lines that fail those checks are skipped and listed in `failed`. They stay on the wishlist.

If every bookable line already has a pending booking, the stored Cashfree session is reused. Otherwise new pending bookings are created under one payment. Lines stay on the wishlist (`checked_out` stays `false`) until that payment is confirmed.

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "bookings": [],
  "failed": [
    {
      "item_id": "item_123",
      "message": "This item is priced on request and cannot be paid online"
    }
  ],
  "checkout": {
    "cashfreeOrderId": "cf_...",
    "paymentSessionId": "session_...",
    "amount": 5000,
    "currency": "INR",
    "environment": "sandbox"
  }
}
```

`checkout` is `null` when nothing could be booked. `environment` is `production` when `CASHFREE_ENV` is `production`.

`400` if the wishlist has no open lines. Pay with the returned `paymentSessionId`. Confirming payment is `GET /bookings/orders/:orderId/verify` and the bookings webhook. See [bookings.md](./bookings.md).
