# Wens Force — Bodyguard Lookup API

> **Base URL:** `http://localhost:3000/api/v1`  
> **Route prefix:** `/bodyguards`

These are the client browse and unlock routes mounted in `app.js`. Bodyguard onboarding stages are a separate router and are **not** mounted. See [bodyguard-onboarding.md](./bodyguard-onboarding.md).

Locked browse uses the standard success envelope. Unlocked-list and photo upload return their own JSON.

Page size for locked browse is **3**. Page 1 is free. Page 2+ charges **1** credit the first time a signed-in client opens that page for a sub-category. The highest unlocked page is stored on `browse_page_unlocks` (`client_id` + `sub_category_id`) and expires after `BROWSE_PAGE_UNLOCK_DAYS` (default 7). A later request for an unexpired page does not charge again.

---

## GET `/bodyguards/locked-profiles`

Auth is optional. Page 2+ without a client token cannot charge credits.

| Query | |
|-------|--|
| `city` | city filter |
| `category` | `event` or `permanent` |
| `sub_category` | for example `armed` or `unarmed` |
| `page` | defaults to `1` |

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "profiles": [],
  "hasMore": false,
  "page": 1,
  "pageSize": 3,
  "unlocked_pages": 1,
  "browse_unlock_expires_at": null,
  "loadMoreCredit": 0
}
```

`credit` is included after a newly paid page: `{ "client_id", "credits" }`. `unlocked_pages` is how far this client can go in the current sub-category before paying again. `browse_unlock_expires_at` is when that pass ends, or `null` while only the free page is open. `loadMoreCredit` is `0` when the next page is already unlocked or no further page exists, and `1` when the next page still has to be paid. `unlock_expiry_hours` is `UNLOCK_EXPIRY_HOURS` (default 48) so the client can tell the user how long a profile reveal lasts.

---

## GET `/bodyguards/unlocked-profiles`

**Auth:** Bearer token, `entity_type` `client`.

Returns profiles whose `unlocked_profiles` row is still active: `expires_at` is null, or `expires_at` is in the future. A lapsed unlock is omitted.

**Response `200`:** a JSON array of unlocked bodyguard profiles. This route does not use the success envelope.

`401`: `{ "message": "Unauthorized" }`

---

## GET `/bodyguards/:bodyguardId/unlocked-profile`

**Auth:** Bearer token, `entity_type` `client`. The client must have an active unlock for this bodyguard (`expires_at` null or still in the future).

**Response `200`:** `{ "profile": { ... } }` inside the success envelope.

---

## POST `/bodyguards/:bodyguardId/unlock`

**Auth:** Bearer token, `entity_type` `client`.

Debits the bodyguard's `credit` cost and stores `unlocked_profiles.expires_at`. Lifetime is `UNLOCK_EXPIRY_HOURS` (default **48**).

A second call does not debit again while that row is still active (`expires_at` null or in the future), and `unlock_expiry_hours` is omitted. After it lapses, the same row is updated in place: credits are charged again and `unlocked_at` / `expires_at` are refreshed. The unique key is `(client_id, entity_type, entity_id)`, so expiry does not create a second row. A new unlock includes `unlock_expiry_hours`.

**Response `200`:**

```json
{
  "success": true,
  "message": "Success",
  "profile": {},
  "credit": { "client_id": "cl_123", "credits": 8 },
  "already_unlocked": false,
  "unlock_expiry_hours": 48
}
```

---

## POST `/bodyguards/bodyguards/:id/photo`

No auth on this route. `multipart/form-data`, field name `photo`, max 10 MB, image MIME type.

The mounted path is `/api/v1/bodyguards` plus `/bodyguards/:id/photo`.

**Response `200`:**

```json
{
  "success": true,
  "photo_blurred_key": "Bodyguards/Blurred/..."
}
```

Only the blurred teaser key is stored in S3. The full photo is `photo_url` (Firebase URL). Locked listings return a signed blurred URL as `photo_url`; unlocked profiles return the Firebase `photo_url`, and `images` (`[{ category, url }]`). `resume_url` is never returned.

`400`: `{ "error": "No file uploaded" }` or `{ "error": "File must be an image" }`

`500`: `{ "error": "Upload failed" }`
