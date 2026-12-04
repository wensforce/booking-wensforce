# Wens Force — Client Profile API

> **Base URL:** `http://localhost:3000/api/v1`  
> **Route prefix:** `/client`  
> **Auth:** `Authorization: Bearer <access_token>` and `entity_type` `client`

Success responses use `{ "success": true, "message": "Success", ...payload }`. Email OTP uses `"message": "OTP sent successfully"`.

`profile_photo_url` in responses is a signed URL when the stored value is an S3 key.

---

## GET `/client/profile`

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "profile": {
    "id": "cl_123",
    "first_name": "Priya",
    "last_name": "Mehta",
    "email": "priya@example.com",
    "profile_photo_url": "https://...",
    "country_code": "+91",
    "phone": "9820012345",
    "city": "Mumbai",
    "state": "Maharashtra",
    "country": "India",
    "pincode": "400001",
    "status": "active"
  }
}
```

---

## POST `/client/profile/email-otp`

Sends a 6-digit OTP after checking the email is not used by another client.

```json
{ "email": "priya@example.com" }
```

**Response `200`:** `{ "expires_in": 300 }` with message `OTP sent successfully`.

`409` if another client already has that email.

---

## PATCH `/client/profile`

At least one of `first_name`, `last_name`, `profile_photo_url`, or `email` is required. Changing `email` also requires `email_otp` from the OTP route.

```json
{
  "first_name": "Priya",
  "last_name": "Mehta",
  "profile_photo_url": null,
  "email": "priya@example.com",
  "email_otp": "123456"
}
```

| Field | Rules |
|-------|--------|
| `first_name`, `last_name` | 1–80 characters |
| `profile_photo_url` | URL up to 500 characters, or `null` |
| `email` | valid email, max 180 |
| `email_otp` | 6 digits |

**Response `200`:** `{ "profile": { ... } }`

---

## POST `/client/profile/photo`

`multipart/form-data`, field name `photo`. Max 10 MB. JPEG, PNG, or WebP.

**Response `200`:** `{ "profile": { ... } }` with the new signed photo URL.
