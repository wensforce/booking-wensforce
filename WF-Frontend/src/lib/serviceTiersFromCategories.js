import { s3Key } from "./s3Key";

/**
 * @typedef {object} ServiceTier
 * @property {string} [id]
 * @property {string} key
 * @property {string} title
 * @property {string} description
 * @property {string[]} tags
 * @property {string} [imageKey]
 * @property {string} [imageWideKey]
 * @property {string} [iconKey]
 * @property {string} [storedIconKey]
 * @property {string} [storedImageKey]
 * @property {string} [storedImageWideKey]
 * @property {boolean} [isActive]
 */

/**
 * @typedef {object} ApiProductCategory
 * @property {string} [id]
 * @property {string} [slug]
 * @property {string} [name]
 * @property {string} [description]
 * @property {string} [icon]
 * @property {unknown} [tags]
 * @property {number} [sort_order]
 * @property {boolean} [is_active]
 * @property {string} [image_key]
 * @property {string} [image_wide_key]
 */

/**
 * @param {unknown} tags
 * @returns {string[]}
 */
function parseTags(tags) {
  if (!Array.isArray(tags)) {
    return [];
  }

  return tags.filter((tag) => typeof tag === "string" && tag.trim());
}

/**
 * Maps API category rows to service tier cards.
 * An empty result means the catalog returned no categories; the type page
 * shows the coming soon state for that case.
 *
 * @param {ApiProductCategory[]} apiCategories
 * @returns {ServiceTier[]}
 */
export function serviceTiersFromCategories(apiCategories) {
  if (!Array.isArray(apiCategories) || apiCategories.length === 0) {
    return [];
  }

  return apiCategories
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((row) => {
      const slug = row.slug ?? row.id ?? "";

      return {
        id: row.id,
        key: slug,
        title: row.name ?? "Service",
        description: row.description ?? "",
        tags: parseTags(row.tags),
        imageKey: s3Key(row.image_key),
        imageWideKey: s3Key(row.image_wide_key),
        iconKey: s3Key(row.icon),
        storedIconKey:
          typeof row.icon === "string" && row.icon.includes("/") ? row.icon : "",
        storedImageKey: typeof row.image_key === "string" ? row.image_key : "",
        storedImageWideKey:
          typeof row.image_wide_key === "string" ? row.image_wide_key : "",
        isActive: row.is_active !== false,
      };
    });
}
