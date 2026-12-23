// Whether the device can afford the finer finish: textured wood and leather, the detailed book.
// Phones and machines with few cores get the plain version, which is what the bake alone gives.
export const HIGH_DETAIL = (() => {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (/Mobi|Android|iPhone|iPad/i.test(nav.userAgent)) return false;
  if ((nav.hardwareConcurrency ?? 8) <= 4) return false;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false;
  return true;
})();

// A phone or tablet: a small GPU behind a dense screen, so fewer pixels and lighter effects.
export const MOBILE = (() => {
  if (typeof navigator === "undefined") return false;
  if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) return true;
  // iPadOS reports itself as a Mac
  return navigator.maxTouchPoints > 1 && matchMedia("(pointer: coarse)").matches;
})();

/** A phone gets the halved copy of the largest textures (name-m.webp): a quarter of the memory. */
export const tex = (name: string) => (MOBILE ? `${name}-m` : name);

/** Render resolution range: the monitor moves between these by how the frames keep up. */
export const DPR: [number, number] = MOBILE ? [1, 1.5] : [1, 1.75];
