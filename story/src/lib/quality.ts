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
