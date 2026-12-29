// Side view tractor with a front blade, facing right. It pushes the snow off the line
// under the name, dumps it over the right end and backs out.

const VIEW_W = 232;
const VIEW_H = 134;
const GROUND = 128;
const BLADE = 196; // view x of the cutting edge
const REAR = { x: 54, y: 92, r: 36 };
const FRONT = { x: 146, y: 106, r: 22 };

const lugs = (x: number, y: number, r: number, count: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (360 / count) * i;
    return `<rect x="${x - 3}" y="${y - r - 1}" width="6" height="8" rx="1.5" transform="rotate(${angle} ${x} ${y})" fill="#0c0e10"/>`;
  }).join("");

const bolts = (x: number, y: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i;
    return `<circle cx="${x + Math.cos(angle) * r}" cy="${y + Math.sin(angle) * r}" r="1.6" fill="#5b6270"/>`;
  }).join("");

const wheel = ({ x, y, r }: typeof REAR, count: number) => `
  <g data-wheel="${r}">
    ${lugs(x, y, r, count)}
    <circle cx="${x}" cy="${y}" r="${r - 3}" fill="#171a1e"/>
    <circle cx="${x}" cy="${y}" r="${r - 8}" fill="none" stroke="#2b3038" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="url(#trRim)"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="none" stroke="#8d96a3" stroke-width="1.5"/>
    <path d="M${x - r * 0.5} ${y}H${x + r * 0.5}M${x} ${y - r * 0.5}V${y + r * 0.5}" stroke="#aeb6c2" stroke-width="3" stroke-linecap="round"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.2}" fill="#2b3038"/>
    ${bolts(x, y, r * 0.34)}
  </g>`;

const puff = (delay: number) => `
  <circle cx="126" cy="22" r="3" fill="#c9d2de" opacity="0">
    <animate attributeName="cy" values="22;-14" dur="1.5s" begin="${delay}s" repeatCount="indefinite"/>
    <animate attributeName="cx" values="126;104" dur="1.5s" begin="${delay}s" repeatCount="indefinite"/>
    <animate attributeName="r" values="3;11" dur="1.5s" begin="${delay}s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0.55;0" dur="1.5s" begin="${delay}s" repeatCount="indefinite"/>
  </circle>`;

const ART = `
<svg viewBox="0 0 ${VIEW_W} ${VIEW_H}" width="100%" height="100%" overflow="visible">
  <defs>
    <linearGradient id="trBody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#86efac"/><stop offset="0.35" stop-color="#4ade80"/><stop offset="1" stop-color="#15803d"/>
    </linearGradient>
    <linearGradient id="trGlass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e0f2fe" stop-opacity="0.85"/><stop offset="1" stop-color="#38667f" stop-opacity="0.75"/>
    </linearGradient>
    <linearGradient id="trSteel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#4b5563"/><stop offset="0.55" stop-color="#cbd5e1"/><stop offset="1" stop-color="#64748b"/>
    </linearGradient>
    <radialGradient id="trRim"><stop offset="0" stop-color="#f1f5f9"/><stop offset="1" stop-color="#94a3b8"/></radialGradient>
    <linearGradient id="trBeam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fef9c3" stop-opacity="0.45"/><stop offset="1" stop-color="#fef9c3" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="M164 70 232 56V100L164 77Z" fill="url(#trBeam)"/>
  ${puff(0)}${puff(0.5)}${puff(1)}
  <path d="M123 66V30h7v36" fill="#2b3038"/>
  <path d="M121 30h11v-4h-11z" fill="#6b7280"/>
  <path d="M38 62 44 16h54l12 50Z" fill="url(#trGlass)"/>
  <path d="M56 34a8 8 0 1 1 16 0 8 8 0 0 1-16 0Z" fill="#e8b48f"/>
  <path d="M55 31c1-12 17-12 18 0l4 1v3H55Z" fill="#ef4444"/>
  <path d="M50 66c0-22 8-25 14-25s14 4 16 25Z" fill="#1f3a5f"/>
  <path d="m74 52 14-6" stroke="#1f3a5f" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="90" cy="47" rx="3" ry="10" transform="rotate(-28 90 47)" fill="none" stroke="#14171a" stroke-width="3"/>
  <path d="M38 64 44 16M98 16l12 50M74 16l3 50" stroke="#166534" stroke-width="4" stroke-linecap="round"/>
  <path d="M47 24 58 20 46 44Z" fill="#fff" opacity="0.35"/>
  <path d="M36 18q0-9 10-9h52q9 0 10 9Z" fill="url(#trBody)"/>
  <rect x="36" y="16" width="73" height="4" rx="2" fill="#14532d"/>
  <rect x="66" y="3" width="11" height="7" rx="3" fill="#fb923c">
    <animate attributeName="fill" values="#fb923c;#fff7ed;#fb923c" dur="0.8s" repeatCount="indefinite"/>
  </rect>
  <path d="M30 66q0-6 8-6h70l4 4h48q8 0 8 9v27H92V76H30Z" fill="url(#trBody)"/>
  <path d="M112 68h48" stroke="#bbf7d0" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
  <path d="M96 84h68v16H96Z" fill="#14532d"/>
  <path d="M150 72v22M155 72v22M160 72v22" stroke="#052e16" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="163" cy="72" r="4.5" fill="#fef9c3" stroke="#475569" stroke-width="1.5"/>
  <text x="104" y="79" font-family="'JetBrains Mono',monospace" font-size="9" font-weight="700" fill="#052e16">platon</text>
  <path d="M16 92a38 38 0 0 1 74-4l-9 4a29 29 0 0 0-56 3Z" fill="url(#trBody)"/>
  <rect x="24" y="66" width="7" height="6" rx="1.5" fill="#ef4444"/>
  <path d="M84 100h52v8H84Z" fill="#2b3038"/>
  <path d="M92 96h14v14H92Z" fill="#475569"/>
  ${wheel(REAR, 22)}
  <path d="M128 100a22 22 0 0 1 38-2l-6 4a15 15 0 0 0-26 2Z" fill="#166534"/>
  ${wheel(FRONT, 16)}
  <path d="M150 96 184 104M140 110 184 116" stroke="#374151" stroke-width="5" stroke-linecap="round"/>
  <path d="M152 90 178 104" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>
  <path d="M182 76q18 22 14 52h-10q6-26-10-48Z" fill="url(#trSteel)" stroke="#334155" stroke-width="1.5"/>
  <path d="M184 82q10 14 10 28" fill="none" stroke="#f8fafc" stroke-width="1.5" opacity="0.7"/>
  <rect x="184" y="124" width="14" height="4" rx="1" fill="#facc15"/>
  <g data-mound transform="scale(0)">
    <path d="M194 128q2-18 14-22 4-10 14-6 14 0 16 12 10 4 10 16Z" fill="#e8f1ff"/>
    <path d="M204 112q8-10 20-6M222 118q10-2 14 6" fill="none" stroke="#b9cbe6" stroke-width="2" stroke-linecap="round"/>
  </g>
</svg>`;

export type Tractor = ReturnType<typeof createTractor>;

export function createTractor(layer: HTMLElement) {
  const el = document.createElement("div");
  el.style.cssText = "position:absolute;left:0;top:0;z-index:3;will-change:transform";
  el.innerHTML = ART;
  layer.appendChild(el);
  const wheels = Array.from(el.querySelectorAll<SVGGElement>("[data-wheel]"));
  const mound = el.querySelector<SVGGElement>("[data-mound]")!;
  let travelled = 0;
  let size = 1; // px per view unit

  return {
    // frontX, ground: page coordinates of the cutting edge and of the surface
    draw(frontX: number, ground: number, width: number, step: number, load: number) {
      size = width / VIEW_W;
      travelled += step;
      el.style.width = `${width}px`;
      el.style.height = `${VIEW_H * size}px`;
      const bounce = Math.sin(travelled / 7) * 0.8;
      el.style.transform = `translate(${frontX - BLADE * size}px, ${ground - GROUND * size + bounce}px)`;
      for (const g of wheels) {
        const r = Number(g.dataset.wheel);
        const center = r === REAR.r ? REAR : FRONT;
        const angle = (travelled / (r * size)) * (180 / Math.PI);
        g.setAttribute("transform", `rotate(${angle % 360} ${center.x} ${center.y})`);
      }
      const s = Math.min(1, load);
      mound.setAttribute("transform", `translate(${BLADE} ${GROUND}) scale(${s}) translate(${-BLADE} ${-GROUND})`);
    },
    fade(opacity: number) {
      el.style.opacity = `${Math.max(0, Math.min(1, opacity))}`;
    },
    remove() {
      el.remove();
    },
  };
}
