import { useEffect, useMemo, useState } from "react";
import { resolveImageUrl } from "../api/s3.api";

/**
 * @typedef {object} CatalogAssetItem
 * @property {string} key
 * @property {string} [imageKey]
 * @property {string} [iconKey]
 */

/**
 * Presigns catalog S3 keys via `GET /s3/image-url`.
 *
 * @param {CatalogAssetItem[]} items
 * @returns {{
 *   imageSources: Record<string, import("expo-image").ImageSource>;
 *   iconSources: Record<string, import("expo-image").ImageSource>;
 * }}
 */
export function useResolvedCatalogAssets(items) {
  /** @type {Record<string, import("expo-image").ImageSource>} */
  const [imageSources, setImageSources] = useState({});
  /** @type {Record<string, import("expo-image").ImageSource>} */
  const [iconSources, setIconSources] = useState({});

  const signature = useMemo(
    () =>
      items
        .map((item) => `${item.key}|img:${item.imageKey ?? ""}|ico:${item.iconKey ?? ""}`)
        .join("|"),
    [items],
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (items.length === 0) {
        setImageSources((current) => (Object.keys(current).length === 0 ? current : {}));
        setIconSources((current) => (Object.keys(current).length === 0 ? current : {}));
        return;
      }

      /** @type {Array<Promise<readonly ["image" | "icon", string, import("expo-image").ImageSource | undefined]>>} */
      const tasks = [];

      for (const item of items) {
        if (item.imageKey) {
          tasks.push(
            (async () => {
              try {
                const url = await resolveImageUrl(item.imageKey);
                const source = url
                  ? /** @type {import("expo-image").ImageSource} */ ({ uri: url })
                  : undefined;
                return /** @type {const} */ (["image", item.key, source]);
              } catch {
                return /** @type {const} */ (["image", item.key, undefined]);
              }
            })(),
          );
        }

        if (item.iconKey) {
          tasks.push(
            (async () => {
              try {
                const url = await resolveImageUrl(item.iconKey);
                const source = url
                  ? /** @type {import("expo-image").ImageSource} */ ({ uri: url })
                  : undefined;
                return /** @type {const} */ (["icon", item.key, source]);
              } catch {
                return /** @type {const} */ (["icon", item.key, undefined]);
              }
            })(),
          );
        }
      }

      const resolved = await Promise.all(tasks);

      if (cancelled) {
        return;
      }

      /** @type {Record<string, import("expo-image").ImageSource>} */
      const nextImages = {};
      /** @type {Record<string, import("expo-image").ImageSource>} */
      const nextIcons = {};

      for (const [kind, key, source] of resolved) {
        if (!source) continue;
        if (kind === "image") nextImages[key] = source;
        else nextIcons[key] = source;
      }

      setImageSources(nextImages);
      setIconSources(nextIcons);
    }

    void load();

    return () => {
      cancelled = true;
    };
    // `signature` already describes `items`. The array identity changes when a
    // parent passes a new empty list, which would retrigger this effect.
  }, [signature]);

  return { imageSources, iconSources };
}
