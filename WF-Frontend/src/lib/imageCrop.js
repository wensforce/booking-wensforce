/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Largest box of `aspect` that fits inside the max size.
 *
 * @param {[number, number]} aspect
 * @param {number} maxWidth
 * @param {number} maxHeight
 * @returns {{ width: number, height: number }}
 */
export function fitFrame(aspect, maxWidth, maxHeight) {
  if (maxWidth <= 0 || maxHeight <= 0 || !aspect?.[0] || !aspect?.[1]) {
    return { width: 0, height: 0 };
  }

  const ratio = aspect[0] / aspect[1];
  let width = maxWidth;
  let height = width / ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * ratio;
  }

  return { width, height };
}

/**
 * Scale that covers the frame. The crop window never shows empty space.
 *
 * @param {number} imageWidth
 * @param {number} imageHeight
 * @param {number} frameWidth
 * @param {number} frameHeight
 * @returns {number}
 */
export function coverScale(imageWidth, imageHeight, frameWidth, frameHeight) {
  if (imageWidth <= 0 || imageHeight <= 0) return 1;
  return Math.max(frameWidth / imageWidth, frameHeight / imageHeight);
}

/**
 * @param {{ x: number, y: number }} translate
 * @param {number} scale
 * @param {{ width: number, height: number }} image
 * @param {{ width: number, height: number }} frame
 * @returns {{ x: number, y: number }}
 */
export function clampTranslate(translate, scale, image, frame) {
  const minX = Math.min(0, frame.width - image.width * scale);
  const minY = Math.min(0, frame.height - image.height * scale);
  return {
    x: clamp(translate.x, minX, 0),
    y: clamp(translate.y, minY, 0),
  };
}

/**
 * @param {number} scale
 * @param {{ width: number, height: number }} image
 * @param {{ width: number, height: number }} frame
 * @returns {{ x: number, y: number }}
 */
export function centeredTranslate(scale, image, frame) {
  return clampTranslate(
    {
      x: (frame.width - image.width * scale) / 2,
      y: (frame.height - image.height * scale) / 2,
    },
    scale,
    image,
    frame,
  );
}

/**
 * Source-pixel crop matching the frame after pan and zoom.
 *
 * @param {{ x: number, y: number }} translate
 * @param {number} scale
 * @param {{ width: number, height: number }} image
 * @param {{ width: number, height: number }} frame
 * @returns {{ originX: number, originY: number, width: number, height: number }}
 */
export function sourceCropRect(translate, scale, image, frame) {
  const originX = clamp(Math.round(-translate.x / scale), 0, Math.max(0, image.width - 1));
  const originY = clamp(Math.round(-translate.y / scale), 0, Math.max(0, image.height - 1));
  const width = clamp(Math.round(frame.width / scale), 1, image.width - originX);
  const height = clamp(Math.round(frame.height / scale), 1, image.height - originY);
  return { originX, originY, width, height };
}

/**
 * @param {{ width: number, height: number }} rect
 * @returns {number}
 */
export function outputWidth(rect) {
  if (rect.width <= 0 || rect.height <= 0) return 1;
  const ratio = rect.width / rect.height;
  const longEdge = 1600;
  if (ratio >= 1) return Math.min(longEdge, rect.width);
  return Math.min(Math.round(longEdge * ratio), rect.width);
}
