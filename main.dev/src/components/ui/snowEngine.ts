// Falling snow that piles up on [data-snow] blocks and can be rolled into snowballs.
// Flakes live in viewport coordinates, piles and balls in page coordinates.

const COLUMN = 4; // px per pile column
const MAX_PILE = 15; // snow limit on a block, px
const CORNER = 16; // pile tapers towards the rounded corners of a block
const DEPOSIT = 2.4;
const START_RADIUS = 7;
const MAX_RADIUS = 30;
const MAX_BALLS = 12;
const GRAVITY = 1600;
const STACK_OVERLAP = 0.85;

type Flake = { x: number; y: number; r: number; speed: number; drift: number; alpha: number };

type Support =
  | { kind: "block"; el: Element; dx: number }
  | { kind: "ball"; ball: Ball; dx: number }
  | { kind: "floor" };

// support === null means the ball is falling (or held)
type Ball = { x: number; y: number; r: number; vy: number; support: Support | null };

type Block = { el: Element; left: number; top: number; width: number; pile: Float32Array };

const pileCap = (column: number, width: number) => {
  const x = (column + 0.5) * COLUMN;
  return MAX_PILE * Math.max(0, Math.min(1, x / CORNER, (width - x) / CORNER));
};

export function startSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const piles = new WeakMap<Element, Float32Array>();
  const balls: Ball[] = [];
  let blocks: Block[] = [];
  let flakes: Flake[] = [];
  let held: Ball | null = null;
  const pointer = { x: 0, y: 0 };
  let width = 0;
  let height = 0;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const newFlake = (y: number): Flake => ({
    x: Math.random() * width,
    y,
    r: Math.random() * 1.8 + 1,
    speed: Math.random() * 50 + 40,
    drift: Math.random() * 16 - 8,
    alpha: Math.random() * 0.4 + 0.45,
  });

  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = calm ? 0 : Math.round(Math.min(160, Math.max(60, width / 9)));
    flakes = Array.from({ length: count }, () => newFlake(-Math.random() * height));
  };

  const measure = () => {
    blocks = Array.from(document.querySelectorAll("[data-snow]"), (el) => {
      const rect = el.getBoundingClientRect();
      const columns = Math.ceil(rect.width / COLUMN);
      let pile = piles.get(el);
      if (!pile || pile.length !== columns) {
        // data-snow="full" blocks start with a drift already on them
        const full = el.getAttribute("data-snow") === "full";
        pile = new Float32Array(columns).map((_, i) =>
          full ? pileCap(i, rect.width) * (0.75 + 0.25 * Math.sin(i / 5) * Math.sin(i / 13)) : 0,
        );
        piles.set(el, pile);
      }
      return {
        el,
        left: rect.left + window.scrollX,
        top: rect.top + window.scrollY,
        width: rect.width,
        pile,
      };
    });
  };

  const snowAt = (block: Block, x: number) => {
    const column = Math.floor((x - block.left) / COLUMN);
    return column >= 0 && column < block.pile.length ? block.pile[column] : 0;
  };

  const deposit = (block: Block, x: number) => {
    const center = Math.floor((x - block.left) / COLUMN);
    for (let k = -3; k <= 3; k++) {
      const i = center + k;
      if (i < 0 || i >= block.pile.length) continue;
      const added = block.pile[i] + DEPOSIT * (1 - Math.abs(k) / 4);
      block.pile[i] = Math.min(added, pileCap(i, block.width));
    }
  };

  // Removes the snow under the held ball and returns its area
  const scoop = (x: number, y: number, reach: number) => {
    let area = 0;
    for (const block of blocks) {
      if (y < block.top - MAX_PILE - reach || y > block.top + reach) continue;
      const from = Math.max(0, Math.floor((x - reach - block.left) / COLUMN));
      const to = Math.min(block.pile.length - 1, Math.floor((x + reach - block.left) / COLUMN));
      for (let i = from; i <= to; i++) {
        area += block.pile[i] * COLUMN;
        block.pile[i] = 0;
      }
    }
    return area;
  };

  // How many balls are stacked under this one
  const depth = (ball: Ball): number =>
    ball.support?.kind === "ball" ? 1 + depth(ball.support.ball) : 0;

  const fall = (ball: Ball, dt: number) => {
    ball.vy += GRAVITY * dt;
    const nextY = ball.y + ball.vy * dt;
    let surface = document.documentElement.scrollHeight;
    let support: Support = { kind: "floor" };

    for (const block of blocks) {
      const inside = ball.x >= block.left && ball.x <= block.left + block.width;
      if (inside && block.top >= ball.y && block.top < surface) {
        surface = block.top;
        support = { kind: "block", el: block.el, dx: ball.x - block.left };
      }
    }
    for (const other of balls) {
      // A finished snowman (3 balls) takes no more balls on top
      if (other === ball || !other.support || depth(other) >= 2) continue;
      const dx = ball.x - other.x;
      const top = other.y - other.r * STACK_OVERLAP;
      if (Math.abs(dx) < other.r * 0.9) {
        if (top >= ball.y && top < surface) {
          surface = top;
          support = { kind: "ball", ball: other, dx: dx * 0.3 };
        }
      } else if (Math.hypot(dx, nextY - other.y) < (ball.r + other.r) * 0.9) {
        // Glancing hit: slide off to the side
        ball.x = other.x + Math.sign(dx) * (ball.r + other.r) * 0.9;
      }
    }

    if (nextY + ball.r < surface) {
      ball.y = nextY;
      return;
    }
    ball.y = surface - ball.r;
    ball.vy = 0;
    ball.support = support;
    if (support.kind === "ball") ball.x = support.ball.x + support.dx;
  };

  // Keeps a resting ball attached to whatever holds it
  const follow = (ball: Ball) => {
    const support = ball.support;
    if (!support) return;
    if (support.kind === "block") {
      const block = blocks.find((b) => b.el === support.el);
      if (!block || support.dx > block.width) {
        ball.support = null;
        return;
      }
      ball.x = block.left + support.dx;
      ball.y = block.top - ball.r;
    } else if (support.kind === "ball") {
      const base = support.ball;
      if (!base.support || !balls.includes(base)) {
        ball.support = null;
        return;
      }
      ball.x = base.x + support.dx;
      ball.y = base.y - base.r * STACK_OVERLAP - ball.r;
    } else {
      ball.y = document.documentElement.scrollHeight - ball.r;
    }
  };

  const drawPile = (block: Block) => {
    const top = block.top - window.scrollY;
    if (top < -MAX_PILE || top > height + MAX_PILE) return;
    const left = block.left - window.scrollX;
    ctx.beginPath();
    ctx.moveTo(left, top + 1);
    block.pile.forEach((h, i) => {
      ctx.lineTo(left + Math.min(block.width, (i + 0.5) * COLUMN), top - h);
    });
    ctx.lineTo(left + block.width, top + 1);
    ctx.fillStyle = "#e8f1ff";
    ctx.fill();
  };

  const circle = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  const drawBall = (ball: Ball) => {
    const x = ball.x - window.scrollX;
    const y = ball.y - window.scrollY;
    const shade = ctx.createRadialGradient(
      x - ball.r * 0.35, y - ball.r * 0.35, ball.r * 0.2, x, y, ball.r,
    );
    shade.addColorStop(0, "#ffffff");
    shade.addColorStop(1, "#b9cbe6");
    ctx.beginPath();
    ctx.arc(x, y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();
  };

  const drawSnowman = (head: Ball) => {
    if (head.support?.kind !== "ball") return;
    const body = head.support.ball;
    const bx = body.x - window.scrollX;
    const by = body.y - window.scrollY;
    ctx.strokeStyle = "#8a5a33";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      const elbow = bx + side * body.r * 1.7;
      ctx.beginPath();
      ctx.moveTo(bx + side * body.r * 0.85, by);
      ctx.lineTo(elbow, by - body.r * 0.6);
      ctx.moveTo(elbow - side * body.r * 0.3, by - body.r * 0.45);
      ctx.lineTo(elbow, by - body.r * 0.15);
      ctx.stroke();
    }
    const x = head.x - window.scrollX;
    const y = head.y - window.scrollY;
    const eye = Math.max(1.3, head.r * 0.11);
    circle(x - head.r * 0.35, y - head.r * 0.2, eye, "#111317");
    circle(x + head.r * 0.3, y - head.r * 0.2, eye, "#111317");
    ctx.beginPath();
    ctx.moveTo(x, y - head.r * 0.02);
    ctx.lineTo(x + head.r * 1.05, y + head.r * 0.15);
    ctx.lineTo(x, y + head.r * 0.25);
    ctx.fillStyle = "#ff8a2a";
    ctx.fill();
  };

  let previous = performance.now();
  let frame = 0;

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    measure();
    ctx.clearRect(0, 0, width, height);

    for (const flake of flakes) {
      const lastY = flake.y;
      flake.y += flake.speed * dt;
      flake.x = (flake.x + flake.drift * dt + width) % width;

      const pageX = flake.x + window.scrollX;
      const landed = blocks.find((block) => {
        if (pageX < block.left || pageX > block.left + block.width) return false;
        const surface = block.top - window.scrollY - snowAt(block, pageX);
        return lastY < surface && flake.y >= surface;
      });
      if (landed) deposit(landed, pageX);
      if (landed || flake.y > height) {
        Object.assign(flake, newFlake(-flake.r));
        continue;
      }
      circle(flake.x, flake.y, flake.r, `rgba(255,255,255,${flake.alpha})`);
    }

    // Let steep bumps slide into their neighbours
    for (const block of blocks) {
      const pile = block.pile;
      for (let i = 1; i < pile.length; i++) {
        const slope = pile[i] - pile[i - 1];
        if (Math.abs(slope) > 1.5) {
          const moved = (Math.abs(slope) - 1.5) * 0.25 * Math.sign(slope);
          pile[i] -= moved;
          pile[i - 1] = Math.min(pile[i - 1] + moved, pileCap(i - 1, block.width));
        }
      }
      drawPile(block);
    }

    if (held) {
      held.x = pointer.x + window.scrollX;
      held.y = pointer.y + window.scrollY;
      const area = scoop(held.x, held.y, held.r * 0.8);
      held.r = Math.min(MAX_RADIUS, Math.sqrt(held.r ** 2 + area * 0.3));
    }
    for (const ball of balls) {
      if (ball === held) continue;
      if (ball.support) follow(ball);
      else fall(ball, dt);
    }
    balls.forEach(drawBall);
    balls.filter((ball) => depth(ball) === 2).forEach(drawSnowman);

    frame = requestAnimationFrame(tick);
  };

  // What can be grabbed at a viewport point
  const grabbable = (x: number, y: number) => {
    const px = x + window.scrollX;
    const py = y + window.scrollY;
    const ball = [...balls].reverse().find((b) => Math.hypot(px - b.x, py - b.y) <= b.r + 6);
    if (ball) return { ball };
    const onPile = blocks.some((block) => {
      const snow = snowAt(block, px);
      return snow > 1.5 && py >= block.top - snow - 8 && py <= block.top + 4;
    });
    return onPile ? { ball: null } : null;
  };

  const isControl = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest("button, a, input, textarea, video");

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || held || isControl(e.target)) return;
    const hit = grabbable(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (hit.ball) {
      held = hit.ball;
      // Draw it on top of the others
      balls.splice(balls.indexOf(held), 1);
    } else {
      held = { x: 0, y: 0, r: START_RADIUS, vy: 0, support: null };
      if (balls.length >= MAX_BALLS) balls.shift();
    }
    held.support = null;
    held.vy = 0;
    held.x = e.clientX + window.scrollX;
    held.y = e.clientY + window.scrollY;
    balls.push(held);
    document.body.style.cursor = "grabbing";
  };

  const onPointerMove = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (!held && e.pointerType === "mouse") {
      const hover = !isControl(e.target) && grabbable(e.clientX, e.clientY);
      document.body.style.cursor = hover ? "grab" : "";
    }
  };

  const release = () => {
    held = null;
    document.body.style.cursor = "";
  };

  // On touch screens, keep the page still while a snowball is in hand
  const onTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0];
    if (!isControl(e.target) && grabbable(touch.clientX, touch.clientY)) e.preventDefault();
  };
  const onTouchMove = (e: TouchEvent) => {
    if (held) e.preventDefault();
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("touchstart", onTouchStart, { passive: false });
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", release);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    document.body.style.cursor = "";
  };
}
