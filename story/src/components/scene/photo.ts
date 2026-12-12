import { CanvasTexture, LoadingManager, SRGBColorSpace, TextureLoader, VideoTexture, type Texture } from "three";
import type { Chapter } from "@/content";

const cache = new Map<string, Texture>();
// the default manager feeds the preloader's progress, which would be set while an exhibit renders
const loader = new TextureLoader(new LoadingManager());

export function photoTexture(chapter: Chapter, index: number): Texture {
  return printTexture(chapter.id, index, chapter.photo);
}

export function printTexture(key: string, index: number, src?: string, label = "P H O T O"): Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const t = makePrint(index, src, label);
  cache.set(key, t);
  return t;
}

function makePrint(index: number, src: string | undefined, label: string): Texture {
  if (src) {
    const t = loader.load(src);
    t.colorSpace = SRGBColorSpace;
    return t;
  }
  const w = 800;
  const h = 1000;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const hues = [28, 200, 12, 160, 38, 220, 350];
  const hue = hues[index % hues.length];
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, `hsl(${hue} 45% 62%)`);
  g.addColorStop(0.55, `hsl(${hue + 18} 36% 46%)`);
  g.addColorStop(1, `hsl(${hue + 30} 30% 34%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const s = ctx.createRadialGradient(w * 0.68, h * 0.3, 10, w * 0.68, h * 0.3, w * 0.55);
  s.addColorStop(0, "rgba(255,240,210,0.55)");
  s.addColorStop(1, "rgba(255,240,210,0)");
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  figure(ctx, w, h, index);
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = "300 150px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(String(index + 1).padStart(2, "0"), w / 2, h * 0.62);
  ctx.font = "500 26px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText(label, w / 2, h * 0.7);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function figure(ctx: CanvasRenderingContext2D, w: number, h: number, index: number) {
  const x = w * (0.36 + (index % 3) * 0.12);
  const top = h * 0.24;
  const u = h * 0.085;
  ctx.fillStyle = "rgba(14,10,8,0.9)";
  ctx.beginPath();
  ctx.arc(x, top + u * 0.55, u * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - u * 0.55, top + u * 1.25);
  ctx.quadraticCurveTo(x - u * 1.1, top + u * 1.5, x - u * 1.0, top + u * 4.4);
  ctx.lineTo(x - u * 0.45, top + u * 4.6);
  ctx.lineTo(x - u * 0.5, h);
  ctx.lineTo(x + u * 0.5, h);
  ctx.lineTo(x + u * 0.45, top + u * 4.6);
  ctx.lineTo(x + u * 1.0, top + u * 4.4);
  ctx.quadraticCurveTo(x + u * 1.1, top + u * 1.5, x + u * 0.55, top + u * 1.25);
  ctx.closePath();
  ctx.fill();
}

/**
 * A muted, looping clip (an .mp4 with a .webm beside it). Nothing is fetched until play() is first called, and the
 * caller pauses it whenever the exhibit is out of view, so it costs nothing elsewhere.
 */
export function clipTexture(src: string) {
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "none";
  video.crossOrigin = "anonymous";
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  video.src = src;
  // H.264 for Safari and most browsers; builds that cannot decode it (e.g. bare Chromium) get the VP9 twin
  const webm = src.replace(/\.mp4$/, ".webm");
  if (webm !== src)
    video.addEventListener("error", () => {
      if (video.currentSrc.endsWith(".webm")) return;
      video.src = webm;
      if (want) video.play().catch(() => {});
    });
  const tex = new VideoTexture(video);
  tex.colorSpace = SRGBColorSpace;
  let want = false;
  return {
    tex,
    /** true once a frame is decoded and can replace the poster */
    get ready() {
      return video.readyState >= 2;
    },
    set playing(on: boolean) {
      if (on === want) return;
      want = on;
      if (on) video.play().catch(() => (want = false));
      else video.pause();
    },
    dispose() {
      video.pause();
      video.removeAttribute("src");
      video.load();
      tex.dispose();
    },
  };
}
