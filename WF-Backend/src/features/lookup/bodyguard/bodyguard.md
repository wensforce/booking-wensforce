# Wens Force — Bodyguard Lookup API Guide (Client App)

> **Base URL:** `http://localhost:3000/api/v1`  
> **Content-Type:** `application/json`  
> **Route prefix:** `/bodyguards` (full path: `/api/v1/bodyguards`)  
> **Primary client:** Wens Force Client App (`wens-force-frontend`)

Browse bodyguard profiles before and after credit unlock. Locked profiles hide sensitive fields (phone, photo, price, KYC). Unlocked profiles return the full profile for bodyguards the client has paid credits to reveal and whose unlock has not expired.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Schema Reference](#2-schema-reference)
3. [Field Visibility](#3-field-visibility)
4. [Get Locked Profiles](#4-get-locked-profiles)
5. [Get Unlocked Profiles](#5-get-unlocked-profiles)
6. [Unlock Profile](#6-unlock-profile)
7. [Pagination & Type Logic](#7-pagination--type-logic)
8. [Frontend Integration](#8-frontend-integration)
9. [Error Reference](#9-error-reference)

---

## 1. Overview

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/v1/bodyguards/locked-profiles` | `GET` | No | Browse masked profiles by category, optional city, and page |
| `/api/v1/bodyguards/unlocked-profiles` | `GET` | Bearer token | List full profiles the client has unlocked and that have not expired |
| `/api/v1/bodyguards/:bodyguardId/unlock` | `POST` | Bearer token | Spend credits to reveal a locked profile |
| `/api/v1/bodyguards/admin/:catalog/:id` | `DELETE` | Bearer admin | Delete one `real` or `dummy` profile, its S3 photos, and real-profile unlock rows |

### Typical client flow

1. Client selects **Event** or **Permanent** on the bodyguard type screen.
2. Listing screen calls **Get Locked Profiles** with `category=event` or `category=permanent`.
3. **Near Me** filter sends the client's saved `city`; **All** omits `city`.
4. Client taps **Reveal Profile** → `POST /api/v1/bodyguards/:bodyguardId/unlock` deducts credits and unlocks the profile.
5. **Get Unlocked Profiles** returns full details for unlocks that are still active.

---

## 2. Schema Reference

### `BodyguardCategory` enum

```prisma
enum BodyguardCategory {
  permanent   // long-term / dedicated bodyguard
  event       // short-term / event-based booking
}
```

| Value | UI label | Use when |
|-------|----------|----------|
| `event` | Event Bodyguards | Temporary assignments, events, packages |
| `permanent` | Permanent Bodyguards | Long-term dedicated protection |

### `BodyguardType` enum

```prisma
enum BodyguardType {
  free
  paid
  in_house
}
```

| Value | Meaning |
|-------|---------|
| `free` | No credits required to view full profile |
| `paid` | Credits deducted per the `Credit` table tier containing `Bodyguard.selling_price` |
| `in_house` | WENS Force internal staff |

The locked-profiles endpoint returns **at most one profile per type** (`in_house`, `paid`, `free`) per page — up to **3 profiles** per response.

### Location filter (`current_address`)

Bodyguards store location in a JSON column:

```json
{
  "current_city": "Mumbai",
  "current_state": "Maharashtra",
  "current_area": "Andheri",
  "current_house": "...",
  "current_pin": "400053"
}
```

When `city` is passed as a query param, it is matched against `current_address.current_city`.

---

## 3. Field Visibility

### Locked profile fields (`GET /locked-profiles`)

Returned **before** the client spends credits:

| Field | Type | Notes |
|-------|------|-------|
| `id` | `string` | Bodyguard UUID |
| `name` | `string` | Present in DB; UI may mask as `Guard #XXXX` |
| `gender` | `string \| null` | |
| `physique` | `object \| null` | e.g. `{ "tall": "5'11\"", "kg": "85", ... }` |
| `experience` | `string \| null` | e.g. `"5 yrs"` |
| `army_regime` | `string \| null` | Military background |
| `skills` | `string[] \| null` | Skill tags |
| `category` | `"event" \| "permanent"` | |
| `type` | `"free" \| "paid" \| "in_house"` | |
| `credit` | `number` | Credits required to unlock |

**Not included in locked response:** `phone`, `photo`, `languages`, `price`, `kyc`, `preferred_job_locations`.

### Unlocked profile fields (`GET /unlocked-profiles`)

All locked fields **plus**:

| Field | Type | Notes |
|-------|------|-------|
| `phone` | `string \| null` | Contact number |
| `photo` | `string \| null` | Profile photo URL / base64 |
| `languages` | `object \| null` | Language proficiency map |
| `price` | `number \| null` | Service price (INR) |
| `kyc` | `object \| null` | Verification status objects |
| `preferred_job_locations` | `array \| null` | Preferred work cities |

---

## 4. Get Locked Profiles

Browse masked bodyguard cards for a category, optionally filtered by city.

```
GET /api/v1/bodyguards/locked-profiles
```

**Auth:** None required.

### Query parameters

| Param | Required | Type | Default | Description |
|-------|----------|------|---------|-------------|
| `category` | Yes | `"event" \| "permanent"` | — | Service tier selected by the client |
| `city` | No | `string` | — | Filter by `current_address.current_city`. Omit for all locations. |
| `page` | No | `number` | `1` | Page index (see [Pagination & Type Logic](#6-pagination--type-logic)) |

### Example — Near Me (Mumbai, event bodyguards)

```http
GET /api/v1/bodyguards/locked-profiles?category=event&city=Mumbai&page=1
```

### Example — All locations (permanent bodyguards)

```http
GET /api/v1/bodyguards/locked-profiles?category=permanent&page=1
```

### Success response — `200 OK`

Returns a **JSON array** (not wrapped in `{ success, data }`). Empty array if no matches.

```json
[
  {
    "id": "bg-1042-a1b2c3d4",
    "name": "Rajesh Kumar",
    "gender": "male",
    "physique": {
      "tall": "5'11\"",
      "kg": "85",
      "chest": "42",
      "biceps": "16"
    },
    "experience": "8 yrs",
    "army_regime": "Indian Army",
    "skills": ["Armed", "VIP Escort", "Driver"],
    "category": "event",
    "type": "in_house",
    "credit": 1
  },
  {
    "id": "bg-2088-e5f6g7h8",
    "name": "Amit Singh",
    "gender": "male",
    "physique": { "tall": "6'0\"", "kg": "90" },
    "experience": "5 yrs",
    "army_regime": null,
    "skills": ["Unarmed", "Crowd Control"],
    "category": "event",
    "type": "paid",
    "credit": 2
  },
  {
    "id": "bg-3011-i9j0k1l2",
    "name": "Vikram Patel",
    "gender": "male",
    "physique": { "tall": "5'10\"", "kg": "78" },
    "experience": "3 yrs",
    "army_regime": "CRPF",
    "skills": ["Special Ops"],
    "category": "event",
    "type": "free",
    "credit": 0
  }
]
```

### Error response — `500`

```json
{
  "message": "Internal error description"
}
```

---

## 5. Get Unlocked Profiles

Returns full profile details for every bodyguard the authenticated client has unlocked.

```
GET /api/v1/bodyguards/unlocked-profiles
```

**Auth:** Required — `Authorization: Bearer <access_token>`

The middleware reads `req.user.entity_id` as the client ID and looks up rows in `unlocked_profiles` where `entity_type = "bodyguard"` and the unlock is still active (`expires_at` is null, or `expires_at` is in the future). A lapsed unlock is left out.

### Example request

```http
GET /api/v1/bodyguards/unlocked-profiles
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Success response — `200 OK`

Returns a **JSON array** of unlocked bodyguard profiles. Empty array if the client has not unlocked any profiles.

```json
[
  {
    "id": "bg-1042-a1b2c3d4",
    "name": "Rajesh Kumar",
    "gender": "male",
    "physique": { "tall": "5'11\"", "kg": "85" },
    "experience": "8 yrs",
    "army_regime": "Indian Army",
    "skills": ["Armed", "VIP Escort", "Driver"],
    "category": "event",
    "type": "in_house",
    "credit": 1,
    "phone": "+919876543210",
    "photo": "https://cdn.example.com/photos/bg-1042.jpg",
    "languages": {
      "language_english": 2,
      "language_hindi": 2,
      "language_marathi": 1
    },
    "price": 5000,
    "kyc": {
      "police_verification": "approved",
      "digilocker_kyc": "approved"
    },
    "preferred_job_locations": [
      { "city": "Mumbai", "state": "Maharashtra", "area": "Andheri", "pin": "400053" }
    ]
  }
]
```

### Error responses

**401 — missing or invalid token / no client ID**

```json
{
  "message": "Unauthorized"
}
```

**500**

```json
{
  "message": "Internal error description"
}
```

---

## 6. Unlock Profile

Spend credits to reveal a locked bodyguard profile. An unlock lasts `UNLOCK_EXPIRY_HOURS` hours (default **48**), stored on `unlocked_profiles.expires_at`.

Calling this again does not charge while that row is still active (`expires_at` null or in the future). After it lapses, the same row is updated: credits are charged again and `unlocked_at` / `expires_at` are refreshed. The unique key is `(client_id, entity_type, entity_id)`, so a second row is never inserted.

```
POST /api/v1/bodyguards/:bodyguardId/unlock
```

**Auth:** Required — `Authorization: Bearer <access_token>` (client only)

### Path parameters

| Param | Type | Description |
|-------|------|-------------|
| `bodyguardId` | `string` | Bodyguard UUID from the locked listing |

### Example request

```http
POST /api/v1/bodyguards/bg-1042-a1b2c3d4/unlock
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Success response — `200 OK`

```json
{
  "success": true,
  "message": "Success",
  "profile": {
    "id": "bg-1042-a1b2c3d4",
    "name": "Rajesh Kumar",
    "phone": "+919876543210",
    "photo": "https://cdn.example.com/photos/bg-1042.jpg",
    "price": 5000,
    "credit": 1,
    "category": "event",
    "type": "paid"
  },
  "credit": {
    "client_id": "client-uuid",
    "credits": 4
  },
  "already_unlocked": false,
  "unlock_expiry_hours": 48
}
```

### Error responses

**400 — insufficient credits**

```json
{
  "success": false,
  "error_code": "BAD_REQUEST",
  "message": "Insufficient credits to reveal this profile",
  "details": {
    "required": 3,
    "available": 1
  }
}
```

**404 — bodyguard or wallet not found**

```json
{
  "success": false,
  "error_code": "NOT_FOUND",
  "message": "Bodyguard not found"
}
```

---

## 7. Pagination & Type Logic

The backend fetches profiles **type-wise** in parallel:

```
For each type in [in_house, paid, free]:
  findMany where { type, category, current_city? }
  skip = page - 1
  take = 1
```

| `page` | Behaviour |
|--------|-----------|
| `1` | First bodyguard of each type (up to 3 results) |
| `2` | Second bodyguard of each type |
| `3` | Third bodyguard of each type |
| … | Continues per type independently |

Notes:

- Maximum **3 profiles per response** (one per `BodyguardType`).
- If a type has no match for the given `city` / `category` / `page`, that type contributes nothing — the array may have 0–3 items.
- `page` defaults to `1` when omitted or invalid.

### Filter combinations (frontend)

| UI filter | Query sent |
|-----------|------------|
| **Near Me** (default) | `category` + `city=<client.profile.city>` + `page` |
| **All** | `category` + `page` (no `city`) |

---

## 8. Frontend Integration

### API module

`wens-force-frontend/src/app/api/bodyguard.api.js`

```javascript
import api from "../../api/axios";

export const getLockedProfiles = async ({ category, city, page = 1 }) => {
  const response = await api.get("/bodyguards/locked-profiles", {
    params: {
      category,
      page,
      ...(city ? { city } : {}),
    },
  });
  return response.data;
};
```

### Screen mapping

| Screen | Route | API call |
|--------|-------|----------|
| Bodyguard type selection | `bodyguardType.js` | — (navigates with `category` param) |
| Locked listing | `bodyguard.listing.js` | `GET /api/v1/bodyguards/locked-profiles` |

### Navigation params

| Param | Value |
|-------|-------|
| `category` | `"event"` when user picks **Event Bodyguard** |
| `category` | `"permanent"` when user picks **Permanent Bodyguard** |

### Checklist

- [ ] Set `EXPO_PUBLIC_API_BASE_URL` to backend origin (e.g. `http://localhost:3000`)
- [ ] Pass `category` from tier selection into the listing screen
- [ ] Default location filter to **Near Me** using `GET /api/v1/client/profile` → `profile.city`
- [ ] Omit `city` when **All** is selected
- [ ] Increment `page` on scroll / load-more for pagination
- [x] Display `credit` on the **Reveal Profile** CTA
- [x] Fetch balance via `GET /api/v1/client/credits` in listing header
- [x] Call `POST /api/v1/bodyguards/:id/unlock` on reveal
- [x] Navigate to `bodyguard.profile.js` with unlocked profile data

---

## 9. Error Reference

| Status | When | Response shape |
|--------|------|----------------|
| `200` | Success | `BodyguardProfile[]` |
| `401` | Unlocked endpoint — no/invalid token or missing `entity_id` | `{ "message": "Unauthorized" }` |
| `404` | Wrong base path (e.g. `/api/v1/bodyguards/...`) | `{ "success": false, "error_code": "NOT_FOUND", "message": "Route not found" }` |
| `500` | Unhandled server error | `{ "message": "<error message>" }` |

### Common mistakes

| Mistake | Fix |
|---------|-----|
| Calling `/bodyguards/locked-profiles` without base URL prefix | Use full path `/api/v1/bodyguards/locked-profiles`, or set `EXPO_PUBLIC_API_BASE_URL` to `http://localhost:3000/api/v1` and call `/bodyguards/locked-profiles` from the frontend |
| Expecting `{ success, data }` wrapper | Response is a raw array |
| Sending `category=Event Bodyguard` | Use enum value: `event` or `permanent` |
| City mismatch | Ensure `city` matches `current_address.current_city` exactly (case-sensitive) |

---

## Related files

| File | Role |
|------|------|
| `bodyguard.route.js` | Route definitions |
| `bodyguard.controller.js` | Request handlers |
| `bodyguard.service.js` | Service layer |
| `src/dao/BodyguardDAO.js` | Prisma queries & field selects |
| `src/dao/UnlockedProfileDAO.js` | Active unlock lookup (`expires_at`) and renew-in-place upsert |
| `prisma/schema.prisma` | `Bodyguard`, `BodyguardCategory`, `BodyguardType`, `UnlockedProfile.expires_at` |
