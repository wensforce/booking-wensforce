import { s3Key } from "../../lib/s3Key";

export const BODYGUARD_TYPE_PATH = "/(main)/(tabs)/(home)/bodyguard/bodyguardType";
export const CAR_TYPE_PATH = "/(main)/(tabs)/(home)/car/carType";
export const SECURITY_GUARD_TYPE_PATH =
  "/(main)/(tabs)/(home)/securityguard/securityGuardType";
export const GOURMET_CHEF_TYPE_PATH =
  "/(main)/(tabs)/(home)/gourmetchef/gourmetChefType";
export const ADMIN_LISTING_PATH = "/(main)/(tabs)/(home)/admin.listing.page";
export const ADMIN_PRODUCT_IDENTIFIER_PATH =
  "/(main)/(tabs)/(home)/admin.product.identifier";

/** @type {Record<string, string>} */
export const PRODUCT_SLUG_TO_TYPE_PATH = {
  bodyguard: BODYGUARD_TYPE_PATH,
  "car-booking": CAR_TYPE_PATH,
  "security-guard": SECURITY_GUARD_TYPE_PATH,
  "gourmet-chef": GOURMET_CHEF_TYPE_PATH,
};

/**
 * @typedef {object} ProductTypeRoute
 * @property {string} pathname
 * @property {{ productId: string, productSlug: string, productName: string }} params
 */

/**
 * @typedef {object} HomeService
 * @property {string} key
 * @property {string} title
 * @property {string} description
 * @property {string} [imageKey]
 * @property {string} [iconKey]
 * @property {() => void} onPress
 */

/**
 * @typedef {object} ApiProduct
 * @property {string} [id]
 * @property {string} [slug]
 * @property {string} [name]
 * @property {string} [description]
 * @property {string} [icon]
 * @property {boolean} [is_active]
 * @property {number} [sort_order]
 * @property {string} [image_key]
 */

/**
 * @param {ApiProduct[]} products
 * @param {(target: ProductTypeRoute) => void} [navigateToProductType]
 * @returns {HomeService[]}
 */
export function homeServicesFromProducts(products, navigateToProductType) {
  if (!Array.isArray(products) || products.length === 0) {
    return [];
  }

  return products
    .filter((product) => product.is_active !== false)
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((product) => {
      const slug = product.slug ?? product.id ?? "";
      const typePath = slug ? PRODUCT_SLUG_TO_TYPE_PATH[slug] : undefined;
      const productId = product.id;

      /** @type {() => void} */
      let onPress = () => {};

      if (navigateToProductType && typePath && productId) {
        onPress = () => {
          navigateToProductType({
            pathname: typePath,
            params: {
              productId,
              productSlug: slug,
              productName: product.name ?? "",
            },
          });
        };
      }

      return {
        key: slug || String(product.id),
        title: product.name ?? "Service",
        description: product.description ?? "",
        imageKey: s3Key(product.image_key),
        iconKey: s3Key(product.icon),
        onPress,
      };
    });
}
