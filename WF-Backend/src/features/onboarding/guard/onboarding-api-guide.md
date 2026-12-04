# Wens Force — Onboarding API Testing Guide

> **Base URL:** `https://your-domain.com/api/v1`  
> **Auth:** All onboarding routes require `Authorization: Bearer <access_token>`  
> **Content-Type:** `application/json` unless noted as `multipart/form-data`

---

## Table of Contents

1. [Authentication — Get Token](#1-authentication--get-token)
2. [Bodyguard Onboarding](#2-bodyguard-onboarding)
   - [Stage 0 — Armed / Unarmed](#stage-0--armed--unarmed)
   - [Stage 1 — Personal Details](#stage-1--personal-details)
   - [Stage 2 — Physical Set 1](#stage-2--physical-set-1)
   - [Stage 3 — Physical Set 2](#stage-3--physical-set-2)
   - [Stage 4 — Regiment / Weapons / Civic](#stage-4--regiment--weapons--civic)
   - [Stage 5 — Previous Employer](#stage-5--previous-employer)
   - [Stage 6 — Job Preferences](#stage-6--job-preferences)
   - [Stage 7 — Skill Selection](#stage-7--skill-selection)
   - [Stage 7 — Certificate Upload](#stage-7--certificate-upload)
   - [Stage 8 — Gallery Photos](#stage-8--gallery-photos)
   - [Stage 9 — Profile Photo + Address](#stage-9--profile-photo--address)
   - [GET Profile](#get-bodyguard-profile)
3. [Security Guard Onboarding](#3-security-guard-onboarding)
   - [Stage 1 — Personal Details + Armed Flag](#sg-stage-1--personal-details--armed-flag)
   - [Stage 2 — Physical Measurements](#sg-stage-2--physical-measurements)
   - [Stage 3 — Physical Set 2](#sg-stage-3--physical-set-2)
   - [Stage 4 — Regiment / Weapons / Civic](#sg-stage-4--regiment--weapons--civic)
   - [Stage 5 — Previous Employer](#sg-stage-5--previous-employer)
   - [Stage 6 — Job Preferences](#sg-stage-6--job-preferences)
   - [Stage 7 — Skill Selection](#sg-stage-7--skill-selection)
   - [Stage 7 — Certificate Upload](#sg-stage-7--certificate-upload)
   - [Stage 8 — Profile Photo + Address](#sg-stage-8--profile-photo--address)
   - [GET Profile](#get-security-guard-profile)
4. [Onboarding Flow Summary](#4-onboarding-flow-summary)
5. [Error Reference](#5-error-reference)

---

## 1. Authentication — Get Token

> Complete this first. The `access_token` from step 2 is used in all subsequent requests.

### Step 1 — Send OTP

```
POST /auth/send-otp
Content-Type: application/json
```

**Request**
```json
{
  "country_code": "+91",
  "phone": "9876543210"
}
```

**Response `200`**
```json
{
  "success": true,
  "message": "OTP sent successfully"
}
```

---

### Step 2 — Verify OTP

```
POST /auth/verify-otp
Content-Type: application/json
```

**Request — Bodyguard**
```json
{
  "country_code": "+91",
  "phone": "9876543210",
  "otp": "123456",
  "user_type": "bodyguard"
}
```

**Request — Security Guard**
```json
{
  "country_code": "+91",
  "phone": "9876543211",
  "otp": "123456",
  "user_type": "security_guard"
}
```

**Response `200`**
```json
{
  "success": true,
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "42",
    "user_type": "bodyguard",
    "is_new_user": false
  }
}
```

> Copy `access_token` — paste it as `Bearer <token>` in the `Authorization` header for all requests below.
> If the access token expires, call any protected route; read `X-New-Access-Token` from the response header.

---

## 2. Bodyguard Onboarding

> **Stages must be completed in order: 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → [cert uploads] → 8 → 9 → KYC**  
> Re-submitting a completed stage updates data without resetting progress.

---

### Stage 0 — Armed / Unarmed

```
POST /bodyguards/onboarding/stage/0
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request — Armed**
```json
{
  "is_armed": true
}
```

**Request — Unarmed**
```json
{
  "is_armed": false
}
```

**Response `200`**
```json
{
  "success": true,
  "bodyguard_id": 42,
  "current_stage": 1,
  "next_stage": 1
}
```

---

### Stage 1 — Personal Details

```
POST /bodyguards/onboarding/stage/1
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "first_name": "Rajesh",
  "last_name": "Kumar",
  "email": "rajesh.kumar@email.com",
  "gender": "male",
  "date_of_birth": "1995-06-15",
  "is_convicted": false,
  "referred_by": "REF-007"
}
```

> `email`, `date_of_birth`, `referred_by` are optional.  
> `gender` accepted values: `male` | `female` | `other`  
> ⚠️ `date_of_birth` is **required** if the guard will upload a Driving License certificate (Cashfree DL verification uses it).

**Response `200`**
```json
{
  "success": true,
  "bodyguard_id": 42,
  "current_stage": 2,
  "next_stage": 2
}
```

---

### Stage 2 — Physical Set 1

> Height, weight, chest, biceps, triceps — bodyguard-only fields.

```
POST /bodyguards/onboarding/stage/2
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "height_feet": 5,
  "height_inches": 11,
  "weight_kg": 82.5,
  "chest_inches": 40.0,
  "biceps_inches": 14.5,
  "triceps": "yes"
}
```

> `triceps` accepted values: `yes` | `no` | `na`

**Response `200`**
```json
{
  "success": true,
  "bodyguard_id": 42,
  "current_stage": 3,
  "next_stage": 3
}
```

---

### Stage 3 — Physical Set 2

> Hairstyle, beard, body shape — bodyguard-only fields (security guards skip hairstyle).

```
POST /bodyguards/onboarding/stage/3
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "hairstyle": "buzz_cut",
  "beard_style": "french_beard",
  "stomach": "1",
  "shape": "2"
}
```

> `hairstyle` values: `buzz_cut` | `fauji_crew_cut` | `ivy_league` | `flat_top` | `comb_over` | `tapper_fade` | `side_part` | `caesar_cut` | `bald` | `classic_groomed`  
> `beard_style` values: `french_beard` | `clean_shaved` | `clean_shaved_moustache` | `sikh_kesh` | `tapered_beard` | `ducktail_beard` | `classic_trimmed`  
> `stomach` / `shape` values: `"1"` | `"2"` | `"3"` (send as strings)

**Response `200`**
```json
{
  "success": true,
  "bodyguard_id": 42,
  "current_stage": 4,
  "next_stage": 4
}
```

---

### Stage 4 — Regiment / Weapons / Civic

```
POST /bodyguards/onboarding/stage/4
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request — Armed**
```json
{
  "force_regiment_id": 1,
  "weapon_ids": [1, 2],
  "civilian": "no",
  "ncc": "yes",
  "nss": "no"
}
```

**Request — Unarmed**
```json
{
  "civilian": "yes",
  "ncc": "no",
  "nss": "no"
}
```

> `weapon_ids` — required and non-empty only when the guard registered as **armed** (stage 0).  
> `civilian` / `ncc` / `nss` values: `yes` | `no`  
> `force_regiment_id` — lookup ID from `GET /lookup/force-regiments`

**Response `200`**
```json
{
  "success": true,
  "bodyguard_id": 42,
  "current_stage": 5,
  "next_stage": 5
}
```

---

### Stage 5 — Previous Employer

```
POST /bodyguards/onboarding/stage/5
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request — Has employer**
```json
{
  "has_previous_employer": true,
  "previous_employer": "XYZ Security Services Pvt Ltd"
}
```

**Request — No employer**
```json
{
  "has_previous_employer": false
}
```

> `previous_employer` is **required** when `has_previous_employer` is `true`.

**Response `200`**
```json
{
  "success": true,
  "bodyguard_id": 42,
  "current_stage": 6,
  "next_stage": 6
}
```

---

### Stage 6 — Job Preferences

```
POST /bodyguards/onboarding/stage/6
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "job_type": "permanent",
  "available_from": "2025-09-01"
}
```

> `job_type` values: `permanent` | `temporary`  
> `available_from` — ISO date format `YYYY-MM-DD`

**Response `200`**
```json
{
  "success": true,
  "bodyguard_id": 42,
  "current_stage": 7,
  "next_stage": 7
}
```

---

### Stage 7 — Skill Selection

```
POST /bodyguards/onboarding/stage/7
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request — With certificate-required skills**
```json
{
  "skill_ids": [1, 2, 3]
}
```

**Request — Non-certificate skills only (or empty)**
```json
{
  "skill_ids": [3, 4]
}
```

> `skill_ids` — IDs from `GET /lookup/skills`. Empty array `[]` is allowed.  
> Skills with `requires_certificate: true` (e.g., Driving Skills, First Aid) return `pending_certificates`.  
> If all selected skills have `requires_certificate: false`, stage **automatically advances to 8**.

**Response `200` — Certs required**
```json
{
  "success": true,
  "current_stage": 7,
  "pending_certificates": [
    {
      "skill_id": 1,
      "skill_name": "Driving Skills",
      "certificate_schema": {
        "fields": [
          { "key": "license_number", "label": "License Number", "type": "text",        "required": true  },
          { "key": "expiry",         "label": "Expiry Date",    "type": "date",        "required": true  },
          { "key": "vehicle_class",  "label": "Vehicle Class",  "type": "multiselect", "required": false,
            "options": ["LMV", "HMV", "MCWG"] }
        ]
      }
    },
    {
      "skill_id": 2,
      "skill_name": "First Aid",
      "certificate_schema": {
        "fields": [
          { "key": "cert_number", "label": "Certificate Number", "type": "text", "required": true }
        ]
      }
    }
  ]
}
```

**Response `200` — No certs needed (auto-advance)**
```json
{
  "success": true,
  "current_stage": 8,
  "pending_certificates": []
}
```

---

### Stage 7 — Certificate Upload

> Upload one certificate at a time. Repeat for each skill in `pending_certificates`.  
> **Driving License** is verified via Cashfree before upload — `date_of_birth` must be set at stage 1.

```
POST /bodyguards/onboarding/stage/7/certificate/:skill_id
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**`:skill_id`** — replace with the skill ID (e.g., `1` for Driving Skills)

**Form fields**

| Field | Type | Required | Description |
|---|---|---|---|
| `certificate_file` | File | ✓ | JPEG / PNG / WebP / PDF, max 10 MB |
| `extra_details` | String (JSON) | ✓ | JSON string matching the skill's `certificate_schema` |

**`extra_details` for Driving Skills (skill_id = 1)**
```json
{
  "license_number": "MH0120150012345",
  "expiry": "2031-06-15",
  "vehicle_class": ["LMV", "MCWG"]
}
```

**`extra_details` for First Aid (skill_id = 2)**
```json
{
  "cert_number": "FA-2024-001"
}
```

**`extra_details` for Certified Martial Art (skill_id = 5)**
```json
{
  "certification_body": "AIKF",
  "year_obtained": 2020
}
```

**cURL example — Driving License PDF**
```bash
curl -X POST https://your-domain.com/api/v1/bodyguards/onboarding/stage/7/certificate/1 \
  -H "Authorization: Bearer <access_token>" \
  -F "certificate_file=@/path/to/driving_license.pdf;type=application/pdf" \
  -F 'extra_details={"license_number":"MH0120150012345","expiry":"2031-06-15","vehicle_class":["LMV"]}'
```

**Response `200` — Cert uploaded, more pending**
```json
{
  "success": true,
  "skill_id": 1,
  "skill_name": "Driving Skills",
  "certificate_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
  "extra_details": {
    "license_number": "MH0120150012345",
    "expiry": "2031-06-15",
    "vehicle_class": ["LMV"]
  },
  "certificate_verified": "pending",
  "current_stage": 7
}
```

**Response `200` — Last cert uploaded (stage advances)**
```json
{
  "success": true,
  "skill_id": 2,
  "skill_name": "First Aid",
  "certificate_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
  "extra_details": { "cert_number": "FA-2024-001" },
  "certificate_verified": "pending",
  "current_stage": 8
}
```

---

### Stage 8 — Gallery Photos

> Upload multiple photos (min 1 recommended, max 10). Mark one as primary.  
> Each upload is a **separate POST request**.

```
POST /bodyguards/onboarding/stage/8/photo
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Form fields**

| Field | Type | Required | Description |
|---|---|---|---|
| `photo` | File | ✓ | JPEG / PNG / WebP only (PDFs rejected), max 10 MB |
| `is_primary` | String | — | `"true"` or `"false"` (default: `"false"`) |

**cURL example**
```bash
# Upload primary photo
curl -X POST https://your-domain.com/api/v1/bodyguards/onboarding/stage/8/photo \
  -H "Authorization: Bearer <access_token>" \
  -F "photo=@/path/to/photo1.jpg;type=image/jpeg" \
  -F "is_primary=true"

# Upload additional (non-primary) photo
curl -X POST https://your-domain.com/api/v1/bodyguards/onboarding/stage/8/photo \
  -H "Authorization: Bearer <access_token>" \
  -F "photo=@/path/to/photo2.jpg;type=image/jpeg" \
  -F "is_primary=false"
```

**Response `201`**
```json
{
  "success": true,
  "photo_id": 7,
  "photo_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
  "is_primary": true,
  "sort_order": 0
}
```

> ⚠️ Setting a new photo as `is_primary=true` automatically unsets the previous primary.  
> Stage does **not** auto-advance after photo upload — proceed to stage 9 when ready.

---

### Stage 9 — Profile Photo + Address

> Final onboarding stage. After this, `next_stage` = `"kyc"`.

```
POST /bodyguards/onboarding/stage/9
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Form fields**

| Field | Type | Required | Description |
|---|---|---|---|
| `profile_photo` | File | ✓ | JPEG / PNG / WebP, max 10 MB |
| `address_line1` | String | ✓ | Current address line 1 |
| `address_line2` | String | — | Current address line 2 |
| `address_city` | String | ✓ | |
| `address_state` | String | ✓ | |
| `address_country` | String | — | Default: `India` |
| `address_pincode` | String | ✓ | 6-digit pincode |
| `permanent_address_line1` | String | — | |
| `permanent_address_line2` | String | — | |
| `permanent_city` | String | — | |
| `permanent_state` | String | — | |
| `permanent_country` | String | — | Default: `India` |
| `permanent_pincode` | String | — | 6-digit pincode |
| `preferred_city` | String | — | Preferred work city |
| `preferred_state` | String | — | |
| `preferred_latitude` | Number | — | |
| `preferred_longitude` | Number | — | |
| `language_ids` | String (repeated) | — | Language IDs from lookup |

**cURL example**
```bash
curl -X POST https://your-domain.com/api/v1/bodyguards/onboarding/stage/9 \
  -H "Authorization: Bearer <access_token>" \
  -F "profile_photo=@/path/to/profile.jpg;type=image/jpeg" \
  -F "address_line1=Flat 4B, Sunrise Apartments" \
  -F "address_city=Pune" \
  -F "address_state=Maharashtra" \
  -F "address_pincode=411001" \
  -F "permanent_address_line1=12 Main Street" \
  -F "permanent_city=Lucknow" \
  -F "permanent_state=Uttar Pradesh" \
  -F "permanent_pincode=226001" \
  -F "preferred_city=Mumbai" \
  -F "preferred_state=Maharashtra" \
  -F "language_ids=1" \
  -F "language_ids=2"
```

**Response `200`**
```json
{
  "success": true,
  "current_stage": 10,
  "next_stage": "kyc"
}
```

---

### GET Bodyguard Profile

```
GET /bodyguards/profile
Authorization: Bearer <access_token>
```

**Response `200`**
```json
{
  "success": true,
  "id": 42,
  "current_stage": 10,
  "first_name": "Rajesh",
  "last_name": "Kumar",
  "email": "rajesh.kumar@email.com",
  "phone": "9876543210",
  "gender": "male",
  "date_of_birth": "1995-06-15T00:00:00.000Z",
  "is_convicted": false,
  "is_armed": true,
  "height_feet": 5,
  "height_inches": 11,
  "weight_kg": "82.50",
  "chest_inches": "40.00",
  "biceps_inches": "14.50",
  "triceps": "yes",
  "hairstyle": "buzz_cut",
  "beard_style": "french_beard",
  "stomach": "s1",
  "shape": "s2",
  "civilian": "no",
  "ncc": "yes",
  "nss": "no",
  "has_previous_employer": true,
  "previous_employer": "XYZ Security Services Pvt Ltd",
  "job_type": "permanent",
  "available_from": "2025-09-01T00:00:00.000Z",
  "preferred_city": "Mumbai",
  "preferred_state": "Maharashtra",
  "profile_photo_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
  "address_line1": "Flat 4B, Sunrise Apartments",
  "address_city": "Pune",
  "address_state": "Maharashtra",
  "address_pincode": "411001",
  "approval_status": "not_approved",
  "force_regiment": { "id": 1, "name": "BSF", "slug": "bsf" },
  "weapons": [
    { "weapon": { "id": 1, "name": "Revolver", "slug": "revolver" } }
  ],
  "skills": [
    {
      "skill": {
        "id": 1,
        "name": "Driving Skills",
        "slug": "driving_skills",
        "requires_certificate": true
      },
      "certificate_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
      "extra_details": {
        "license_number": "MH0120150012345",
        "expiry": "2031-06-15",
        "vehicle_class": ["LMV"]
      },
      "certificate_verified": "pending"
    }
  ],
  "languages": [
    { "language": { "id": 1, "name": "Hindi", "code": "hi" } }
  ],
  "photos": [
    {
      "id": 7,
      "photo_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
      "is_primary": true,
      "sort_order": 0
    }
  ]
}
```

---

## 3. Security Guard Onboarding

> **Stages: 1 → 2 → 3 → 4 → 5 → 6 → 7 → [cert uploads] → 8 → KYC**  
> Key differences from bodyguard:
> - **No Stage 0** — `is_armed` is part of Stage 1
> - **Stage 2** — no chest / biceps / triceps
> - **Stage 3** — no hairstyle
> - **No gallery** — Stage 8 is profile photo + address (single photo only)

---

### SG Stage 1 — Personal Details + Armed Flag

```
POST /security-guards/onboarding/stage/1
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "first_name": "Suresh",
  "last_name": "Patil",
  "email": "suresh.patil@email.com",
  "gender": "male",
  "date_of_birth": "1996-03-20",
  "is_convicted": false,
  "referred_by": "REF-010",
  "is_armed": false
}
```

> `is_armed` defaults to `false` if omitted.

**Response `200`**
```json
{
  "success": true,
  "security_guard_id": 15,
  "current_stage": 2,
  "next_stage": 2
}
```

---

### SG Stage 2 — Physical Measurements

> Height and weight only — no chest / biceps / triceps / hairstyle.

```
POST /security-guards/onboarding/stage/2
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "height_feet": 5,
  "height_inches": 9,
  "weight_kg": 74.0
}
```

**Response `200`**
```json
{
  "success": true,
  "security_guard_id": 15,
  "current_stage": 3,
  "next_stage": 3
}
```

---

### SG Stage 3 — Physical Set 2

> Beard, stomach, shape — **no hairstyle** field for security guards.

```
POST /security-guards/onboarding/stage/3
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "beard_style": "clean_shaved",
  "stomach": "1",
  "shape": "2"
}
```

**Response `200`**
```json
{
  "success": true,
  "security_guard_id": 15,
  "current_stage": 4,
  "next_stage": 4
}
```

---

### SG Stage 4 — Regiment / Weapons / Civic

```
POST /security-guards/onboarding/stage/4
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request — Unarmed**
```json
{
  "force_regiment_id": 10,
  "weapon_ids": [],
  "civilian": "yes",
  "ncc": "no",
  "nss": "no"
}
```

**Request — Armed**
```json
{
  "force_regiment_id": 1,
  "weapon_ids": [1],
  "civilian": "no",
  "ncc": "yes",
  "nss": "no"
}
```

**Response `200`**
```json
{
  "success": true,
  "security_guard_id": 15,
  "current_stage": 5,
  "next_stage": 5
}
```

---

### SG Stage 5 — Previous Employer

```
POST /security-guards/onboarding/stage/5
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "has_previous_employer": true,
  "previous_employer": "ABC Guards Pvt Ltd"
}
```

**Response `200`**
```json
{
  "success": true,
  "security_guard_id": 15,
  "current_stage": 6,
  "next_stage": 6
}
```

---

### SG Stage 6 — Job Preferences

```
POST /security-guards/onboarding/stage/6
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "job_type": "temporary",
  "available_from": "2025-10-01"
}
```

**Response `200`**
```json
{
  "success": true,
  "security_guard_id": 15,
  "current_stage": 7,
  "next_stage": 7
}
```

---

### SG Stage 7 — Skill Selection

```
POST /security-guards/onboarding/stage/7
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request**
```json
{
  "skill_ids": [1, 3]
}
```

**Response `200` — Cert required**
```json
{
  "success": true,
  "current_stage": 7,
  "pending_certificates": [
    {
      "skill_id": 1,
      "skill_name": "Driving Skills",
      "certificate_schema": {
        "fields": [
          { "key": "license_number", "label": "License Number", "type": "text", "required": true },
          { "key": "expiry",         "label": "Expiry Date",    "type": "date", "required": true },
          { "key": "vehicle_class",  "label": "Vehicle Class",  "type": "multiselect", "required": false,
            "options": ["LMV", "HMV", "MCWG"] }
        ]
      }
    }
  ]
}
```

---

### SG Stage 7 — Certificate Upload

```
POST /security-guards/onboarding/stage/7/certificate/:skill_id
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Form fields** — same as bodyguard cert upload

| Field | Type | Required | Description |
|---|---|---|---|
| `certificate_file` | File | ✓ | JPEG / PNG / WebP / PDF, max 10 MB |
| `extra_details` | String (JSON) | ✓ | JSON matching the skill's `certificate_schema` |

**cURL example — Driving License**
```bash
curl -X POST https://your-domain.com/api/v1/security-guards/onboarding/stage/7/certificate/1 \
  -H "Authorization: Bearer <access_token>" \
  -F "certificate_file=@/path/to/dl.pdf;type=application/pdf" \
  -F 'extra_details={"license_number":"DL0420190005678","expiry":"2029-12-31","vehicle_class":["LMV"]}'
```

**Response `200`**
```json
{
  "success": true,
  "skill_id": 1,
  "skill_name": "Driving Skills",
  "certificate_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
  "extra_details": {
    "license_number": "DL0420190005678",
    "expiry": "2029-12-31",
    "vehicle_class": ["LMV"]
  },
  "certificate_verified": "pending",
  "current_stage": 8
}
```

---

### SG Stage 8 — Profile Photo + Address

> Final onboarding stage for security guards. **Single profile photo only** — no gallery.

```
POST /security-guards/onboarding/stage/8
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Form fields**

| Field | Type | Required | Description |
|---|---|---|---|
| `profile_photo` | File | ✓ | JPEG / PNG / WebP, max 10 MB |
| `address_line1` | String | ✓ | |
| `address_line2` | String | — | |
| `address_city` | String | ✓ | |
| `address_state` | String | ✓ | |
| `address_country` | String | — | Default: `India` |
| `address_pincode` | String | ✓ | 6-digit |
| `permanent_address_line1` | String | — | |
| `permanent_city` | String | — | |
| `permanent_state` | String | — | |
| `permanent_pincode` | String | — | |
| `preferred_city` | String | — | |
| `preferred_state` | String | — | |
| `preferred_latitude` | Number | — | |
| `preferred_longitude` | Number | — | |
| `language_ids` | String (repeated) | — | |

**cURL example**
```bash
curl -X POST https://your-domain.com/api/v1/security-guards/onboarding/stage/8 \
  -H "Authorization: Bearer <access_token>" \
  -F "profile_photo=@/path/to/profile.jpg;type=image/jpeg" \
  -F "address_line1=12 MG Road" \
  -F "address_city=Delhi" \
  -F "address_state=Delhi" \
  -F "address_pincode=110001" \
  -F "language_ids=1" \
  -F "language_ids=2"
```

**Response `200`**
```json
{
  "success": true,
  "current_stage": 9,
  "next_stage": "kyc"
}
```

---

### GET Security Guard Profile

```
GET /security-guards/profile
Authorization: Bearer <access_token>
```

**Response `200`**
```json
{
  "success": true,
  "id": 15,
  "current_stage": 9,
  "first_name": "Suresh",
  "last_name": "Patil",
  "phone": "9876543211",
  "gender": "male",
  "is_armed": false,
  "height_feet": 5,
  "height_inches": 9,
  "weight_kg": "74.00",
  "beard_style": "clean_shaved",
  "stomach": "s1",
  "shape": "s2",
  "has_previous_employer": true,
  "previous_employer": "ABC Guards Pvt Ltd",
  "job_type": "temporary",
  "profile_photo_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
  "address_city": "Delhi",
  "address_state": "Delhi",
  "address_pincode": "110001",
  "approval_status": "not_approved",
  "force_regiment": { "id": 10, "name": "NA", "slug": "na" },
  "weapons": [],
  "skills": [
    {
      "skill": {
        "id": 1,
        "name": "Driving Skills",
        "requires_certificate": true
      },
      "certificate_url": "https://s3.ap-south-1.amazonaws.com/...?X-Amz-Expires=3600...",
      "extra_details": { "license_number": "DL0420190005678", "expiry": "2029-12-31" },
      "certificate_verified": "pending"
    }
  ],
  "languages": [
    { "language": { "id": 1, "name": "Hindi", "code": "hi" } }
  ]
}
```

---

## 4. Onboarding Flow Summary

### Bodyguard Flow

```
Auth (OTP)
    │
    ▼
Stage 0  →  is_armed selection
    │
    ▼
Stage 1  →  Personal details (first_name, last_name, gender, DOB, is_convicted)
    │
    ▼
Stage 2  →  Physical set 1 (height, weight, chest, biceps, triceps)
    │
    ▼
Stage 3  →  Physical set 2 (hairstyle, beard, stomach, shape)
    │
    ▼
Stage 4  →  Force regiment + weapons (if armed) + civilian/NCC/NSS
    │
    ▼
Stage 5  →  Previous employer
    │
    ▼
Stage 6  →  Job preferences (type + available_from)
    │
    ▼
Stage 7  →  Skill selection
    │         └── If cert-required skills selected:
    │               └── Upload each certificate (/stage/7/certificate/:skill_id)
    │                     └── After ALL certs uploaded → auto-advance to Stage 8
    ▼
Stage 8  →  Gallery photos (multiple uploads, max 10, set one as primary)
    │
    ▼
Stage 9  →  Profile photo + address + languages
    │
    ▼
KYC  (POST /kyc/stage/1 → /stage/2 or /stage/3 → /stage/4)
```

### Security Guard Flow

```
Auth (OTP)
    │
    ▼
Stage 1  →  Personal details + is_armed flag
    │
    ▼
Stage 2  →  Physical measurements (height, weight only)
    │
    ▼
Stage 3  →  Physical set 2 (beard, stomach, shape — NO hairstyle)
    │
    ▼
Stage 4  →  Force regiment + weapons (if armed) + civilian/NCC/NSS
    │
    ▼
Stage 5  →  Previous employer
    │
    ▼
Stage 6  →  Job preferences
    │
    ▼
Stage 7  →  Skill selection → [cert uploads if needed]
    │
    ▼
Stage 8  →  Single profile photo + address + languages  ← FINAL STAGE
    │
    ▼
KYC
```

---

## 5. Error Reference

| HTTP Status | `error_code` | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Request body failed Joi validation |
| `400` | `INVALID_EXTRA_DETAILS` | `extra_details` fields failed `certificate_schema` validation |
| `400` | `INVALID_FILE_TYPE` | File MIME type not allowed |
| `401` | `UNAUTHORIZED` | Missing or invalid `Authorization` header |
| `403` | `FORBIDDEN` | JWT entity type doesn't match this route (e.g., vendor hitting bodyguard route) |
| `404` | `NOT_FOUND` | Resource not found (e.g., skill not selected by this guard) |
| `413` | — | File size exceeds 10 MB limit |
| `422` | `STAGE_INCOMPLETE` | Attempted to skip a stage |
| `422` | `ONBOARDING_INCOMPLETE` | KYC accessed before all onboarding stages done |
| `422` | `PAN_NAME_MISMATCH` | PAN card name doesn't match registered name |
| `422` | `AADHAAR_NAME_MISMATCH` | Aadhaar name doesn't match registered name |
| `422` | `AADHAAR_ADDRESS_MISMATCH` | Aadhaar address doesn't match stored current address |
| `423` | `ACCOUNT_BLOCKED` | Account has been blocked by admin |
| `500` | `INTERNAL_ERROR` | Server error |

### Standard Error Response Shape

```json
{
  "success": false,
  "error_code": "VALIDATION_ERROR",
  "message": "first_name is required; gender must be one of [male, female, other]",
  "details": {
    "field": "first_name",
    "constraint": "any.required",
    "message": "first_name is required"
  }
}
```

---

> **Note:** All image responses (`profile_photo_url`, `photo_url`, `certificate_url`) are **pre-signed S3 URLs** valid for **1 hour**. Fetch a fresh profile to get a new URL after expiry.
