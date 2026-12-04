# Wens Force — Auth API Guide (Client App)

> **Base URL:** `http://localhost:3000/api/v1`  
> **Content-Type:** `application/json`  
> **Route prefix:** `/auth`  
> **Primary client:** Wens Force Client App (`com.wens.force.client`)

Phone-based OTP authentication for end-users (clients) who book bodyguard, security, and car services. Successful verification returns a JWT access token. Protected routes use `Authorization: Bearer <access_token>`.

---

## Table of Contents

1. [Sample Client Persona](#1-sample-client-persona)
2. [Schema Reference](#2-schema-reference)
3. [Authentication Flow](#3-authentication-flow)
4. [Send OTP](#4-send-otp)
5. [Verify OTP](#5-verify-otp)
6. [Get Countries](#6-get-countries)
7. [Get States](#7-get-states)
8. [Get Cities](#8-get-cities)
9. [Save Location](#9-save-location)
10. [Logout](#10-logout)
11. [Logout All Devices](#11-logout-all-devices)
12. [Frontend integration checklist](#12-frontend-integration-checklist)
13. [End-to-End Client Journey](#13-end-to-end-client-journey)
14. [Request Validation Rules](#14-request-validation-rules)
15. [Rate Limiting & OTP Policy](#15-rate-limiting--otp-policy)
16. [Error Reference](#16-error-reference)
17. [Supply-Side Auth Types](#17-supply-side-auth-types)

---

## 1. Sample Client Persona

Use this reference persona and payload set when testing the **client booking app** (not the bodyguard onboarding app).

### Reference persona

| Field | Sample value |
|-------|--------------|
| Name | Priya Mehta |
| Role | Client (books services) |
| `country_code` | `"+91"` |
| `phone` | `"9820012345"` |
| `user_type` | `"client"` |
| App | Wens Force Client App |
| `device_type` | `"ios"` |
| `device_id` | `"A1B2C3D4-E5F6-7890-ABCD-EF1234567890"` |
| `device_label` | `"Priya's iPhone 15"` |

### Copy-paste fixture (send-otp / verify-otp)

```json
{
  "country_code": "+91",
  "phone": "9820012345",
  "user_type": "client",
  "device_type": "ios",
  "device_id": "A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
  "device_label": "Priya's iPhone 15"
}
```

### Returning client (same phone, second login)

Same inputs as above. On verify, expect `"is_new_user": false` and the existing `user.id` (UUID) from the `clients` table.

### Android client variant

```json
{
  "country_code": "+91",
  "phone": "9811122233",
  "user_type": "client",
  "device_type": "android",
  "device_id": "android-id-9f3a2b1c-8844-4dd2-a1f0-ccbbe7720199",
  "device_label": "Samsung Galaxy S24"
}
```

---

## 2. Schema Reference

Auth is polymorphic — the `user_type` in the request maps to a row in the corresponding Prisma model. Refresh tokens are stored in `refresh_tokens` with `entity_type` + `entity_id`. All primary keys are app-generated UUID strings.

### `EntityType` enum (`schema.prisma`)

```prisma
enum EntityType {
  bodyguard
  security_guard
  vendor
  client
}
```

### `Client` model (client app)

Clients authenticate against the `clients` table. On first OTP verify, a minimal row is created (profile fields filled later):

```prisma
model Client {
  id           String       @id @db.VarChar(50)
  first_name   String       @db.VarChar(80)
  last_name    String       @db.VarChar(80)
  email        String?      @unique @db.VarChar(180)
  country_code String?      @db.VarChar(5)
  phone        String       @unique @db.VarChar(20)
  city         String?      @db.VarChar(100)
  state        String?      @db.VarChar(100)
  country      String?      @db.VarChar(80)
  pincode      String?      @db.VarChar(10)
  status       ClientStatus @default(active)   // blocked → 423 on login

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  refresh_tokens RefreshToken[]
  secondary      ClientSecondary?

  @@index([status])
  @@map("clients")
}
```

```prisma
enum ClientStatus {
  active
  blocked
  deleted
}
```

### How auth maps to the DB

| API field | DB / JWT mapping |
|-----------|------------------|
| `user_type: "client"` | `refresh_tokens.entity_type = client`, row in `clients` |
| `phone` + `country_code` | Lookup key on `clients.phone` / `clients.country_code` |
| `device_*` fields | Stored on `refresh_tokens` at verify-otp |
| JWT access token payload | `{ sub: client.id, role: "client" }` |
| `req.user` (protected routes) | `{ entity_id: client.id, entity_type: "client" }` |

### AuthDAO model mapping

`AuthDAO` resolves `user_type` to the Prisma Client property name:

| `user_type` | Prisma model | Client property |
|-------------|--------------|-----------------|
| `client` | `Client` | `prisma.client` |
| `bodyguard` | `Bodyguard` | `prisma.bodyguard` |
| `security_guard` | `SecurityGuard` | `prisma.securityGuard` |
| `vendor` | `Vendor` | `prisma.vendor` |

> **Note:** Supply-side apps (bodyguard onboarding, vendor portal) use `user_type` values `bodyguard`, `security_guard`, or `vendor` instead. See [Supply-Side Auth Types](#17-supply-side-auth-types).

---

## 3. Authentication Flow

```
┌──────────────────┐   POST /auth/send-otp    ┌─────────────┐
│  Client App      │ ────────────────────────► │   Server    │
│  (com.wens.force)│ ◄──────────────────────── │   Redis     │
└──────────────────┘   200 OTP sent            └─────────────┘
         │
         │  POST /auth/verify-otp  (user_type: "client")
         ▼
┌──────────────────┐   access_token + user        ┌─────────────┐
│  Client App      │ ◄──────────────────────────── │  clients    │
└──────────────────┘                             └─────────────┘
         │
         │  GET /auth/countries → /auth/states/:country → /auth/cities/:country/:state
         │  PUT /auth/location  (city, state, country, pincode)
         ▼
┌──────────────────┐                              ┌─────────────┐
│  Client App      │ ───────────────────────────► │  clients    │
└──────────────────┘                              └─────────────┘
         │  Authorization: Bearer <access_token>
         ▼
   Booking, profile, payments, etc.
```

| Step | Endpoint | Auth required |
|------|----------|---------------|
| 1 | `POST /auth/send-otp` | No |
| 2 | `POST /auth/verify-otp` | No |
| 3 | `GET /auth/countries` | No |
| 4 | `GET /auth/states/:country` | No |
| 5 | `GET /auth/cities/:country/:state` | No |
| 6 | `PUT /auth/location` | Yes — Bearer access token |
| 7 | `POST /auth/logout` | Yes — Bearer access token |
| 8 | `POST /auth/logout-all` | Yes — Bearer access token |

---

## 4. Send OTP

Generates a 6-digit OTP, stores it in Redis, and dispatches via SMS (MSG91) + WhatsApp (DoubleTick). Re-calling before cooldown = resend.

```
POST /auth/send-otp
Content-Type: application/json
```

### Request body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `phone` | string | Yes | Local number, digits only. Length and leading digits must match `country_code` |
| `country_code` | string | Yes | E.164 prefix, e.g. `"+91"`. Checked together with `phone` |
| `user_type` | string | Yes | `"client"` for the client booking app |
| `device_type` | string | Yes | `"android"` \| `"ios"` \| `"web"` |
| `device_id` | string | Yes | Unique device ID, max 200 chars |
| `device_label` | string | Yes | Human-readable label, max 100 chars |

### Sample input — new client (Priya)

```json
{
  "country_code": "+91",
  "phone": "9820012345",
  "user_type": "client",
  "device_type": "ios",
  "device_id": "A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
  "device_label": "Priya's iPhone 15"
}
```

### Success response `200`

```json
{
  "success": true,
  "message": "OTP sent successfully",
  "expires_in": 300
}
```

### Controller behavior

1. Validates body (`SendOtpSchema`)
2. Looks up `clients` by phone via `AuthDAO.findUserByPhone("client", phone)`
3. Checks account blocking (`clients.status === "blocked"` → `423`)
4. Stores OTP in Redis, dispatches SMS + WhatsApp
5. Returns OTP TTL

---

## 5. Verify OTP

Verifies OTP. A returning client is signed in immediately. A phone that has no `clients` row is not created until `accepted_terms` is `true`.

```
POST /auth/verify-otp
Content-Type: application/json
```

### Request body

Same fields as send-otp, plus `otp`. New clients also send `accepted_terms: true` on the call that should create the account.

| Field | Required | Notes |
|-------|----------|-------|
| `accepted_terms` | Only to create a new client | Boolean. Omitted or `false` never inserts a `clients` row. Ignored for returning clients and for non-client `user_type` values. |

### Sample input — new client, OTP only

```json
{
  "country_code": "+91",
  "phone": "9820012345",
  "otp": "482910",
  "user_type": "client",
  "device_type": "ios",
  "device_id": "A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
  "device_label": "Priya's iPhone 15"
}
```

### Response `200` — new client must accept terms

The OTP is consumed and no `clients` row, tokens, or credits are created. The phone may complete signup for 10 minutes by calling verify again with the same OTP fields and `accepted_terms: true`. Sending a new OTP cancels that grant.

```json
{
  "success": true,
  "message": "Please accept the terms and conditions to create your account.",
  "requires_terms_acceptance": true
}
```

### Sample input — new client accepts terms

```json
{
  "country_code": "+91",
  "phone": "9820012345",
  "otp": "482910",
  "user_type": "client",
  "accepted_terms": true,
  "device_type": "ios",
  "device_id": "A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
  "device_label": "Priya's iPhone 15"
}
```

### Success response `201` — new client

```json
{
  "success": true,
  "message": "User created successfully",
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "user_type": "client",
    "is_new_user": true
  }
}
```

### Success response `200` — returning client

```json
{
  "success": true,
  "message": "Verification successful",
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "user_type": "client",
    "is_new_user": false
  }
}
```

| Response field | Description |
|----------------|-------------|
| `access_token` | Short-lived JWT — send as `Authorization: Bearer` |
| `user.id` | UUID PK in `clients` table |
| `user.user_type` | Always `"client"` for this app |
| `user.is_new_user` | `true` on first-ever login for this phone |

> Clients do not have a `current_stage` field (unlike supply-side entities). The verify response omits it for `user_type: "client"`.

### First-login row creation

A `clients` row is inserted only when verify-otp is valid and `accepted_terms` is `true`. `AuthDAO.createUser("client", …)` inserts a minimal record:

| Field | Value on create |
|-------|-----------------|
| `id` | App-generated UUID (`crypto.randomUUID()`) |
| `phone` | From request |
| `country_code` | From request |
| `first_name` | `""` (placeholder — filled during profile setup) |
| `last_name` | `""` (placeholder — filled during profile setup) |
| `status` | `active` (schema default) |

### Session limit

Max **4 active devices** per client. A 5th login evicts the oldest session.

---

## 6. Get Countries

Returns all country names for location pickers during onboarding. No authentication required.

Data is fetched from the [CountriesNow](https://countriesnow.space) API on first request and cached in Redis under key `countries`.

```
GET /auth/countries
```

### Success response `200`

```json
{
  "success": true,
  "message": "Success",
  "countries": ["India", "United States", "United Kingdom"]
}
```

### Controller behavior

1. Checks Redis cache for key `countries`
2. On cache miss, calls `https://countriesnow.space/api/v0.1/countries`
3. Stores the country name array in Redis and returns it

---

## 7. Get States

Returns state / province names for a given country. No authentication required.

The `:country` path segment must match a value from [Get Countries](#6-get-countries) exactly (e.g. `"India"`). URL-encode spaces and special characters.

Data is cached in Redis under key `states:{country}`.

```
GET /auth/states/:country
```

### Path parameters

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `country` | string | Yes | Country name from GET /auth/countries (e.g. `India`) |

### Sample request — India

```
GET /auth/states/India
```

### Success response `200`

```json
{
  "success": true,
  "message": "Success",
  "states": ["Maharashtra", "Karnataka", "Delhi"]
}
```

### Controller behavior

1. Reads `country` from `req.params`
2. Checks Redis cache for key `states:{country}`
3. On cache miss, calls `https://countriesnow.space/api/v0.1/countries/states?country={country}`
4. Stores the state name array in Redis and returns it

---

## 8. Get Cities

Returns city names for a given country and state. No authentication required.

Both path segments must match values from the countries and states lookup endpoints. URL-encode spaces and special characters.

Data is cached in Redis under key `cities:{country}:{state}`.

```
GET /auth/cities/:country/:state
```

### Path parameters

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `country` | string | Yes | Country name (e.g. `India`) |
| `state` | string | Yes | State name from GET /auth/states/:country (e.g. `Maharashtra`) |

### Sample request — Mumbai region

```
GET /auth/cities/India/Maharashtra
```

### Success response `200`

```json
{
  "success": true,
  "message": "Success",
  "cities": ["Mumbai", "Pune", "Nagpur"]
}
```

### Controller behavior

1. Reads `country` and `state` from `req.params`
2. Checks Redis cache for key `cities:{country}:{state}`
3. On cache miss, calls `https://countriesnow.space/api/v0.1/countries/cities?country={country}&state={state}`
4. Stores the city name array in Redis and returns it

### Frontend picker flow

```
GET /auth/countries
  → user selects "India"
GET /auth/states/India
  → user selects "Maharashtra"
GET /auth/cities/India/Maharashtra
  → user selects "Mumbai"
PUT /auth/location  (with Bearer token)
```

---

## 9. Save Location

Saves the authenticated client's city, state, country, and pincode on the `clients` row. Typically called during onboarding after OTP verify and the location lookup endpoints above.

```
PUT /auth/location
Authorization: Bearer <access_token>
Content-Type: application/json
```

### Request body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `city` | string | Yes | City name, max 100 chars |
| `state` | string | Yes | State / province, max 100 chars |
| `country` | string | Yes | Country name, max 80 chars |
| `pincode` | string | Yes | 6-digit Indian pincode |

### Sample input — Priya (Mumbai)

```json
{
  "city": "Mumbai",
  "state": "Maharashtra",
  "country": "India",
  "pincode": "400001"
}
```

### Success response `200`

```json
{
  "success": true,
  "message": "Location saved successfully",
  "location": {
    "city": "Mumbai",
    "state": "Maharashtra",
    "country": "India",
    "pincode": "400001"
  }
}
```

### Controller behavior

1. Validates body (`SaveLocationSchema`)
2. Reads `entity_id` and `entity_type` from `req.user` (set by `authenticate` middleware)
3. Calls `authService.saveUserLocation(entity_type, entity_id, location)`
4. Persists to `clients.city`, `clients.state`, `clients.country`, `clients.pincode`

### DB mapping (client app)

| Request field | `clients` column |
|---------------|------------------|
| `city` | `city` |
| `state` | `state` |
| `country` | `country` |
| `pincode` | `pincode` |

> Supply-side entities (`bodyguard`, `security_guard`, `vendor`) use the same endpoint; fields map to their respective address/current-address columns via `AuthDAO.updateUserLocation`.

---

## 10. Logout

Revokes the current device's DB session (identified by `device_id` in the access JWT).

```
POST /auth/logout
Authorization: Bearer <access_token>
```

No request body is required.

### Success response `200`

```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## 11. Logout All Devices

Revokes all active sessions for the authenticated user. No body required.

```
POST /auth/logout-all
Authorization: Bearer <access_token>
```

### Success response `200`

```json
{
  "success": true,
  "message": "Logged out from all devices successfully"
}
```

Uses `req.user.entity_id` + `req.user.entity_type` from the access token.

---

## 12. Frontend integration checklist

### At login (`send-otp` / `verify-otp`) — send every time

| Field | Required | Notes |
|-------|----------|-------|
| `phone` | Yes | Digits only. Must match the selected `country_code` |
| `country_code` | Yes | E.164 prefix, e.g. `"+91"` |
| `user_type` | Yes | `"client"` for client app |
| `device_type` | Yes | `"android"`, `"ios"`, or `"web"` |
| `device_id` | Yes | **Stable per device** — links JWT to DB session |
| `device_label` | Yes | Human-readable label, max 100 chars |

### After verify-otp — store

```js
access_token   // from JSON body
```

### Location pickers (before PUT /auth/location)

Call in order — no auth header required:

```
GET /api/v1/auth/countries
GET /api/v1/auth/states/{country}
GET /api/v1/auth/cities/{country}/{state}
```

Use the exact strings returned by each endpoint when submitting PUT /auth/location.

### On every authenticated request

```
Authorization: Bearer <access_token>
```

Optional fallback if using legacy tokens without `device_id` claim:

```
X-Device-Id: <same device_id used at login>
```

### Logout

```
POST /api/v1/auth/logout
Authorization: Bearer <access_token>
```

---

## 13. End-to-End Client Journey

Full flow for **Priya Mehta** (`+91 9820012345`) on iOS:

### Step 1 — Send OTP

```bash
curl -X POST http://localhost:3000/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{
    "country_code": "+91",
    "phone": "9820012345",
    "user_type": "client",
    "device_type": "ios",
    "device_id": "A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
    "device_label": "Priya'\''s iPhone 15"
  }'
```

### Step 2 — Verify OTP (save access_token from response)

```bash
curl -X POST http://localhost:3000/api/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "country_code": "+91",
    "phone": "9820012345",
    "otp": "482910",
    "user_type": "client",
    "device_type": "ios",
    "device_id": "A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
    "device_label": "Priya'\''s iPhone 15"
  }'
```

### Step 3 — Get countries (location picker)

```bash
curl http://localhost:3000/api/v1/auth/countries
```

### Step 4 — Get states for India

```bash
curl http://localhost:3000/api/v1/auth/states/India
```

### Step 5 — Get cities for Maharashtra

```bash
curl http://localhost:3000/api/v1/auth/cities/India/Maharashtra
```

### Step 6 — Save location

```bash
curl -X PUT http://localhost:3000/api/v1/auth/location \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <access_token>" \
  -d '{
    "city": "Mumbai",
    "state": "Maharashtra",
    "country": "India",
    "pincode": "400001"
  }'
```

### Step 7 — Call a protected route

```bash
curl http://localhost:3000/api/v1/client/profile \
  -H "Authorization: Bearer <access_token>"
```

### Step 8 — Logout

```bash
curl -X POST http://localhost:3000/api/v1/auth/logout \
  -H "Authorization: Bearer <access_token>"
```

---

## 14. Request Validation Rules

Validation failures return:

```json
{
  "success": false,
  "error_code": "VALIDATION_ERROR",
  "message": "OTP must be exactly 6 digits",
  "details": {
    "field": "otp",
    "issues": []
  }
}
```

| Field | Rule |
|-------|------|
| `phone` + `country_code` | Digits only. The pair must match that country's length and leading-digit pattern (no trunk `0`). `+91` is 10 digits starting 6–9. `+1` is 10 digits with area code and exchange starting 2–9. |
| `country_code` | `+` followed by 1–4 digits, and a supported calling code |
| `otp` | Exactly 6 digits |
| `user_type` | `"client"` for client app; also accepts `bodyguard`, `security_guard`, `vendor` |
| `device_type` | `android`, `ios`, or `web` |
| `device_id` | Max 200 characters |
| `device_label` | Max 100 characters |
| `city` | Non-empty string, max 100 characters |
| `state` | Non-empty string, max 100 characters |
| `country` | Non-empty string, max 80 characters |
| `pincode` | Exactly 6 digits |

Validated in `auth.validation.js` via `SendOtpSchema`, `VerifyOtpSchema`, and `SaveLocationSchema`.

---

## 15. Rate Limiting & OTP Policy

Per-phone limits in Redis (`otp.service.js`):

| Rule | Value |
|------|-------|
| OTP TTL | 300 s (env: `OTP_EXPIRY_SECONDS`) |
| Resend cooldown | 60 s |
| Max sends / hour | 3 |
| Send lockout | 3600 s |
| Max wrong verify attempts | 3 |
| Verify lockout | 3600 s |

```json
{
  "success": false,
  "error_code": "OTP_RATE_LIMIT",
  "message": "Please wait 45 seconds before requesting another OTP.",
  "retry_after": 45
}
```

---

## 16. Error Reference

| Status | `error_code` | When |
|--------|--------------|------|
| `400` | `VALIDATION_ERROR` | Invalid request body |
| `400` | `OTP_INVALID` | Wrong or expired OTP |
| `401` | `UNAUTHORIZED` | Missing/invalid/expired token |
| `404` | `NOT_FOUND` | User row not found (save location) |
| `423` | `ACCOUNT_BLOCKED` | Client account blocked (`clients.status = blocked`) |
| `429` | `OTP_RATE_LIMIT` | Rate limit exceeded |
| `500` | `OTP_SEND_FAILED` | SMS/WhatsApp dispatch failed |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

---

## 17. Supply-Side Auth Types

The same auth endpoints also serve the **onboarding app** for service providers. Only `user_type` and the target DB table differ:

| App | `user_type` | Prisma model | DB table | Blocked field |
|-----|-------------|--------------|----------|---------------|
| Client booking app | `client` | `Client` | `clients` | `status` |
| Bodyguard onboarding | `bodyguard` | `Bodyguard` | `bodyguards` | `approval_status` |
| Security guard onboarding | `security_guard` | `SecurityGuard` | `security_guards` | `approval_status` |
| Vendor portal | `vendor` | `Vendor` | `vendors` | `status` |

### Sample input — bodyguard (onboarding app only)

```json
{
  "country_code": "+91",
  "phone": "9876543210",
  "user_type": "bodyguard",
  "device_type": "android",
  "device_id": "bg-device-001",
  "device_label": "Bodyguard Pixel 8"
}
```

See `onboarding-api-guide.md` for post-auth onboarding routes.
