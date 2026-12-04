# Wens Force — Product Catalog API

> **Base URL:** `http://localhost:3000/api/v1`  
> **Route prefix:** none (mounted at `/api/v1`)  
> **Auth:** `GET /catalog` is public. `POST /catalog` requires an admin client token.

The client loads products, categories, and sub-categories in one request. The handler reads Redis key `catalog` (24-hour TTL). On a miss it loads every `product_categories` row (including `image_key` and `image_wide_key`) and writes that JSON back to Redis. Which image to show is decided on the client by screen size.

Rows are a tree by `parent_id`:

| `type` | Parent |
|--------|--------|
| `product` | none |
| `category` | a product id |
| `sub_category` | a category id |

---

## GET `/catalog`

**Response `200`** — raw JSON array (not the `{ success, message }` envelope):

```json
[
  {
    "id": "prod_bodyguard",
    "type": "product",
    "parent_id": null,
    "name": "Bodyguard",
    "slug": "bodyguard",
    "description": "Professional protection",
    "image_key": "catalog/bodyguard.jpg",
    "image_wide_key": "catalog/bodyguard-wide.jpg",
    "icon": "shield",
    "tags": null,
    "sort_order": 0,
    "is_active": true,
    "created_at": "2026-10-01T00:00:00.000Z",
    "updated_at": "2026-10-01T00:00:00.000Z"
  }
]
```

| Field | Use |
|-------|-----|
| `image_key` | Phone and tablet card image (S3 key) |
| `image_wide_key` | Desktop web wide card image (S3 key); may be `null` |
| `icon` | Ionicons name or S3 key |

Resolve S3 keys with `GET /api/v1/s3/image-url`.

**Response `500`:** `{ "message": "<error>" }`

---

## POST `/catalog`

Admin only. Creates one `category` (parent is a product) or `sub_category` (parent is a category). Deletes the Redis `catalog` key so the next `GET /catalog` includes the new row.

**Body**

| Field | Required | Notes |
|-------|----------|--------|
| `type` | yes | `category` or `sub_category` |
| `parent_id` | yes | Product id or category id |
| `name` | yes | Max 100 |
| `slug` | yes | Unique, lowercase, max 80 |
| `description` | no | Max 255 |
| `image_key` | no | S3 key, max 500 |
| `image_wide_key` | no | S3 key, max 500 |
| `icon` | no | Ionicons name or S3 key, max 100 |
| `tags` | no | Array of strings |
| `sort_order` | no | Whole number, default `0` |
| `is_active` | no | Default `true` |

**Response `201`:** the created catalog row, same shape as one `GET /catalog` item.

**Response `400` / `403` / `404` / `409`:** `{ success: false, error_code, message }`

---

## PATCH `/catalog/:id`

Admin only. Updates the photo keys and `is_active`. Name, slug, and the other columns stay as they are. Deletes the Redis `catalog` key.

**Body:** `image_key` (string or null), `image_wide_key` (string or null), `icon` (optional string or null, S3 key under `icons/`), `is_active` (boolean). Omit `image_key`, `image_wide_key`, or `icon` to leave that column unchanged.

**Response `200`:** the updated catalog row.

---

## DELETE `/catalog/:id`

Admin only. Deletes a category or sub-category for cars and bodyguards. Refuses with `409` when any profile still uses that row or one of its sub-categories: bodyguards of every type (`free`, `paid`, `in_house`), dummy bodyguards, and cars (`real` and `dummy`), including older slugs such as `event`, `permanent`, `armed`, and `unarmed`. An empty category is removed from the catalog, so the next read omits it for both admins and clients.

**Response `409`:** `{ success: false, error_code: "CONFLICT", message: "Profiles still use this category. Edit or delete those profiles first." }`

**Response `200`:** `{ "success": true }`

---

## Disabled routes

These handlers are commented out. The app does not call them.

| Method | Path | Former Redis key |
|--------|------|------------------|
| GET | `/products` | `products` |
| GET | `/categories/:productId` | `categories:{productId}` |
| GET | `/sub-categories/:categoryId` | `sub_categories:{categoryId}` |
