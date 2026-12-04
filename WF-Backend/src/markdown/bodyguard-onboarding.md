# Wens Force — Bodyguard Onboarding API

> **Status:** defined in `features/onboarding/guard/bodyguard/bodyguard.routes.js` and **not registered** in `app.js`.  
> These paths do not respond until that router is mounted.

The file's own note mounts it at `/bodyguards`, which would collide with the client lookup router already mounted at `/api/v1/bodyguards`.

**Auth (when mounted):** Bearer token and `entity_type` `bodyguard`. Each stage also requires `stageGuard` for that stage number.

| Method | Path | Body |
|--------|------|------|
| POST | `/bodyguards/onboarding/stage/0` | armed / unarmed |
| POST | `/bodyguards/onboarding/stage/1` | personal details |
| POST | `/bodyguards/onboarding/stage/2` | height, weight, chest, biceps, triceps |
| POST | `/bodyguards/onboarding/stage/3` | hairstyle, beard, stomach, shape |
| POST | `/bodyguards/onboarding/stage/4` | regiment, weapons, civilian / NCC / NSS |
| POST | `/bodyguards/onboarding/stage/5` | previous employer |
| POST | `/bodyguards/onboarding/stage/6` | job preferences |
| POST | `/bodyguards/onboarding/stage/7` | skill selection, JSON |
| POST | `/bodyguards/onboarding/stage/7/certificate/:skill_id` | multipart field `certificate`; `extra_details` JSON string. JPEG, PNG, WebP, or PDF, max 10 MB |
| POST | `/bodyguards/onboarding/stage/8/photo` | multipart field `photo`; `is_primary` |
| POST | `/bodyguards/onboarding/stage/9` | multipart field `profile_photo`; address and `language_ids` |
| GET | `/bodyguards/profile` | current bodyguard profile |

Vendor and security-guard onboarding folders have no HTTP routes.
