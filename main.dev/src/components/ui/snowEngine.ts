// Falling snow that piles up on [data-snow] blocks and can be rolled into snowballs.
// When the drift gets too big, a tractor pushes it off together with the snowballs.
// Flakes live in viewport coordinates, piles and balls in page coordinates.
// Piles and balls are separate canvases inside a page-sized layer, so the browser
// scrolls them together with the content instead of us chasing it every frame.

import { createTractor, type Tractor } from "./tractor";

const COLUMN = 4; // px per pile column
const MAX_PILE = 22; // snow limit on a block, px
const CORNER = 16; // pile tapers towards the rounded corners of a block
const FILL_SECONDS = 30; // empty to full, while the block is on screen
const FULL = 0.9;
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
// vx is set once the tractor has thrown the ball off: it then falls through everything
type Ball = { x: number; y: number; r: number; vy: number; support: Support | null; vx?: number };

type Chunk = { x: number; y: number; r: number; vx: number; vy: number; life: number };

type Plow = {
  el: Element;
  tractor: Tractor;
  x: number; // cutting edge, relative to the block
  phase: "push" | "dump" | "back";
  time: number;
  collected: number;
  hit: boolean; // the snowman at the end of the line is already down
};

type Block = { el: Element; left: number; top: number; width: number; pile: Float32Array };

type Sprite = { canvas: HTMLCanvasElement; key: string };

const pileCap = (column: number, width: number) => {
  const x = (column + 0.5) * COLUMN;
  return MAX_PILE * Math.max(0, Math.min(1, x / CORNER, (width - x) / CORNER));
};

export function startSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const page = document.getElementById("root") ?? document.body;
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:absolute;left:0;top:0;width:100%;overflow:hidden;pointer-events:none;z-index:40";
  document.body.appendChild(layer);

  const piles = new WeakMap<Element, Float32Array>();
  const pileSprites = new Map<Element, Sprite>();
  const ballSprites = new Map<Ball, Sprite>();
  const unsettled = new WeakSet<Float32Array>();
  const balls: Ball[] = [];
  let blocks: Block[] = [];
  let flakes: Flake[] = [];
  let held: Ball | null = null;
  let plow: Plow | null = null;
  let chunks: Chunk[] = [];
  let growth = 0;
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
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const widthChanged = canvas.clientWidth !== width;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Phones resize on every address bar show/hide, so keep the flakes then
    if (!widthChanged) return;
    const count = calm ? 0 : Math.round(Math.min(130, Math.max(40, width / 10)));
    flakes = Array.from({ length: count }, () => newFlake(-Math.random() * height));
  };

  const sprite = (): Sprite => {
    const el = document.createElement("canvas");
    el.style.cssText = "position:absolute;left:0;top:0";
    layer.appendChild(el);
    return { canvas: el, key: "" };
  };

  // Resizes a sprite (which clears it) and returns its context in CSS pixels
  const paint = (target: Sprite, w: number, h: number) => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    target.canvas.width = Math.ceil(w * ratio);
    target.canvas.height = Math.ceil(h * ratio);
    target.canvas.style.width = `${w}px`;
    target.canvas.style.height = `${h}px`;
    const context = target.canvas.getContext("2d")!;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return context;
  };

  const place = (target: Sprite, x: number, y: number) => {
    const transform = `translate(${x}px, ${y}px)`;
    if (target.canvas.style.transform !== transform) target.canvas.style.transform = transform;
  };

  const measure = () => {
    layer.style.height = `${page.offsetHeight}px`;
    blocks = Array.from(document.querySelectorAll("[data-snow]"), (el) => {
      const rect = el.getBoundingClientRect();
      const columns = Math.ceil(rect.width / COLUMN);
      let pile = piles.get(el);
      if (!pile || pile.length !== columns) {
        // data-snow="full" blocks start with a drift already on them
        const full = el.getAttribute("data-snow") === "full";
        pile = new Float32Array(columns).map((_, i) =>
          full ? pileCap(i, rect.width) * (0.5 + 0.15 * Math.sin(i / 5) * Math.sin(i / 13)) : 0,
        );
        piles.set(el, pile);
        unsettled.add(pile);
      }
      return {
        el,
        left: rect.left + window.scrollX,
        top: rect.top + window.scrollY,
        width: rect.width,
        pile,
      };
    });
    for (const [el, old] of pileSprites) {
      if (!blocks.some((block) => block.el === el)) {
        old.canvas.remove();
        pileSprites.delete(el);
      }
    }
  };

  const snowAt = (block: Block, x: number) => {
    const column = Math.floor((x - block.left) / COLUMN);
    return column >= 0 && column < block.pile.length ? block.pile[column] : 0;
  };

  // Snow builds up at a steady pace, so the tractor shows up on time on any screen width
  const grow = (block: Block, seconds: number) => {
    const amount = (MAX_PILE * seconds) / FILL_SECONDS;
    let bump = 1;
    for (let i = 0; i < block.pile.length; i++) {
      if (i % 4 === 0) bump = Math.random() * 2;
      block.pile[i] = Math.min(block.pile[i] + amount * bump, pileCap(i, block.width));
    }
    unsettled.add(block.pile);
  };

  const fullness = (block: Block) => {
    let snow = 0;
    let room = 0;
    block.pile.forEach((h, i) => {
      snow += h;
      room += pileCap(i, block.width);
    });
    return room ? snow / room : 0;
  };

  const throwOff = (ball: Ball) => {
    ball.support = null;
    ball.vx = 60 + Math.random() * 90;
    ball.vy = -120 - Math.random() * 120;
  };

  // The ball under a whole stack
  const base = (ball: Ball): Ball => (ball.support?.kind === "ball" ? base(ball.support.ball) : ball);

  const spill = (x: number, y: number, count: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      chunks.push({
        x: x + Math.random() * spread,
        y: y - Math.random() * spread,
        r: Math.random() * 4 + 2,
        vx: Math.random() * 90 + 10,
        vy: -Math.random() * 90,
        life: 1,
      });
    }
  };

  // The drawn snowman on the line tumbles off and is back once the tractor has left
  const knockOver = (snowman: Element) => {
    snowman.animate(
      [
        { transform: "none", opacity: 1, easing: "ease-in" },
        { transform: "translate(60%, 90%) rotate(115deg)", opacity: 0, offset: 0.1 },
        { transform: "none", opacity: 0, offset: 0.9 },
        { transform: "none", opacity: 1 },
      ],
      9000,
    );
  };

  const drive = (dt: number) => {
    const block = blocks[0];
    if (!block) return;
    const size = width < 640 ? 118 : 176;

    if (!plow) {
      if (calm) return;
      const top = block.top - window.scrollY;
      if (top < 0 || top > height) return;
      growth += dt;
      if (growth >= 0.25) {
        grow(block, growth);
        growth = 0;
      }
      if (fullness(block) >= FULL) {
        plow = { el: block.el, tractor: createTractor(layer), x: -24, phase: "push", time: 0, collected: 0, hit: false };
      }
      if (!plow) return;
    }

    const speed = Math.max(90, Math.min(240, block.width / 5));
    let step = 0;
    plow.time += dt;

    if (plow.phase === "push") {
      step = speed * dt;
      plow.x = Math.min(block.width, plow.x + step);
      const reached = Math.min(block.pile.length, Math.ceil(plow.x / COLUMN));
      for (let i = 0; i < reached; i++) {
        if (!block.pile[i]) continue;
        plow.collected += block.pile[i] / pileCap(i, block.width) / block.pile.length;
        block.pile[i] = 0;
        unsettled.add(block.pile);
      }
      const edge = block.left + plow.x;
      const snowman = document.querySelector("[data-snowman]");
      if (!plow.hit && snowman && snowman.getBoundingClientRect().left + window.scrollX <= edge) {
        plow.hit = true;
        knockOver(snowman);
        spill(edge, block.top, 14, 20);
      }
      for (const ball of balls) {
        const root = base(ball);
        if (ball !== held && root.support?.kind === "block" && root.x - root.r <= edge) {
          const stack = balls.filter((other) => base(other) === root);
          stack.forEach(throwOff);
        }
      }
      if (Math.random() < dt * 10) spill(edge, block.top, 1, 6);
      if (plow.x >= block.width) {
        plow.phase = "dump";
        plow.time = 0;
        spill(edge, block.top, 46, 26);
        plow.collected = 0;
      }
    } else if (plow.phase === "dump") {
      if (plow.time > 0.7) {
        plow.phase = "back";
        plow.time = 0;
      }
    } else {
      step = -speed * 1.5 * dt;
      plow.x += step;
    }

    // Fades in on arrival and out on the way back
    const opacity =
      plow.phase === "back" ? 1 - (plow.time - 1) / 0.8 : plow.phase === "push" ? plow.time / 0.4 : 1;
    plow.tractor.draw(block.left + plow.x, block.top, size, step, plow.collected * 2.4);
    plow.tractor.fade(opacity);
    if (plow.phase === "back" && opacity <= 0) {
      plow.tractor.remove();
      plow = null;
      growth = 0;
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
        if (!block.pile[i]) continue;
        area += block.pile[i] * COLUMN;
        block.pile[i] = 0;
        unsettled.add(block.pile);
      }
    }
    return area;
  };

  // How many balls are stacked under this one
  const depth = (ball: Ball): number =>
    ball.support?.kind === "ball" ? 1 + depth(ball.support.ball) : 0;

  const fall = (ball: Ball, dt: number) => {
    ball.vy += GRAVITY * dt;
    if (ball.vx !== undefined) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      return;
    }
    const nextY = ball.y + ball.vy * dt;
    let surface = page.offsetHeight;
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
      ball.y = page.offsetHeight - ball.r;
    }
  };

  // Let steep bumps slide into their neighbours, then redraw if anything changed
  const updatePile = (block: Block) => {
    let target = pileSprites.get(block.el);
    if (!target) pileSprites.set(block.el, (target = sprite()));
    place(target, block.left, block.top - MAX_PILE - 1);
    const key = `${block.width}`;
    const pile = block.pile;
    if (!unsettled.has(pile) && target.key === key) return;
    target.key = key;

    let settled = true;
    for (let i = 1; i < pile.length; i++) {
      const slope = pile[i] - pile[i - 1];
      if (Math.abs(slope) > 1.5) {
        const moved = (Math.abs(slope) - 1.5) * 0.25 * Math.sign(slope);
        pile[i] -= moved;
        pile[i - 1] = Math.min(pile[i - 1] + moved, pileCap(i - 1, block.width));
        if (Math.abs(moved) > 0.05) settled = false;
      }
    }
    if (settled) unsettled.delete(pile);

    const context = paint(target, block.width, MAX_PILE + 2);
    const base = MAX_PILE + 1;
    context.beginPath();
    context.moveTo(0, base + 1);
    pile.forEach((h, i) => {
      context.lineTo(Math.min(block.width, (i + 0.5) * COLUMN), base - h);
    });
    context.lineTo(block.width, base + 1);
    context.fillStyle = "#e8f1ff";
    context.fill();
  };

  const circle = (context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  };

  const drawArms = (context: CanvasRenderingContext2D, c: number, r: number) => {
    context.strokeStyle = "#8a5a33";
    context.lineWidth = 2.5;
    context.lineCap = "round";
    for (const side of [-1, 1]) {
      const elbow = c + side * r * 1.7;
      context.beginPath();
      context.moveTo(c + side * r * 0.85, c);
      context.lineTo(elbow, c - r * 0.6);
      context.moveTo(elbow - side * r * 0.3, c - r * 0.45);
      context.lineTo(elbow, c - r * 0.15);
      context.stroke();
    }
  };

  const drawFace = (context: CanvasRenderingContext2D, c: number, r: number) => {
    const eye = Math.max(1.3, r * 0.11);
    circle(context, c - r * 0.35, c - r * 0.2, eye, "#111317");
    circle(context, c + r * 0.3, c - r * 0.2, eye, "#111317");
    context.beginPath();
    context.moveTo(c, c - r * 0.02);
    context.lineTo(c + r * 1.05, c + r * 0.15);
    context.lineTo(c, c + r * 0.25);
    context.fillStyle = "#ff8a2a";
    context.fill();
  };

  const updateBalls = () => {
    const heads = balls.filter((ball) => depth(ball) === 2);
    const bodies = new Set(heads.map((head) => head.support?.kind === "ball" && head.support.ball));

    for (const ball of balls) {
      let target = ballSprites.get(ball);
      if (!target) ballSprites.set(ball, (target = sprite()));
      const c = ball.r * 2 + 2;
      const face = heads.includes(ball);
      const arms = bodies.has(ball);
      const key = `${ball.r.toFixed(1)} ${face} ${arms}`;
      if (target.key !== key) {
        target.key = key;
        const context = paint(target, c * 2, c * 2);
        const shade = context.createRadialGradient(
          c - ball.r * 0.35, c - ball.r * 0.35, ball.r * 0.2, c, c, ball.r,
        );
        shade.addColorStop(0, "#ffffff");
        shade.addColorStop(1, "#b9cbe6");
        context.beginPath();
        context.arc(c, c, ball.r, 0, Math.PI * 2);
        context.fillStyle = shade;
        context.fill();
        if (arms) drawArms(context, c, ball.r);
        if (face) drawFace(context, c, ball.r);
      }
      target.canvas.style.zIndex = ball === held ? "4" : "1";
      // Thrown balls melt away on the way down
      const gone = ball.vx === undefined ? 0 : (ball.vy - 250) / 450;
      target.canvas.style.opacity = `${Math.max(0, Math.min(1, 1 - gone))}`;
      place(target, ball.x - c, ball.y - c);
    }
    for (const [ball, old] of ballSprites) {
      if (!balls.includes(ball)) {
        old.canvas.remove();
        ballSprites.delete(ball);
      }
    }
  };

  let previous = performance.now();
  let frame = 0;
  let measured = -Infinity;

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    // Blocks only move when the layout changes; the timer catches what the observer misses
    if (now - measured > 500) {
      measured = now;
      measure();
    }
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    ctx.clearRect(0, 0, width, height);

    for (const flake of flakes) {
      const lastY = flake.y;
      flake.y += flake.speed * dt;
      flake.x = (flake.x + flake.drift * dt + width) % width;

      const pageX = flake.x + scrollX;
      const landed = blocks.find((block) => {
        if (pageX < block.left || pageX > block.left + block.width) return false;
        const surface = block.top - scrollY - snowAt(block, pageX);
        return lastY < surface && flake.y >= surface;
      });
      if (landed || flake.y > height) {
        Object.assign(flake, newFlake(-flake.r));
        continue;
      }
      circle(ctx, flake.x, flake.y, flake.r, `rgba(255,255,255,${flake.alpha})`);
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
    drive(dt);
    for (let i = balls.length - 1; i >= 0; i--) {
      if (balls[i].vx !== undefined && balls[i].vy > 700) balls.splice(i, 1);
    }
    for (const chunk of chunks) {
      chunk.vy += GRAVITY * 0.4 * dt;
      chunk.x += chunk.vx * dt;
      chunk.y += chunk.vy * dt;
      chunk.life -= dt * 0.8;
      if (chunk.life > 0) {
        circle(ctx, chunk.x - scrollX, chunk.y - scrollY, chunk.r, `rgba(232,241,255,${chunk.life})`);
      }
    }
    chunks = chunks.filter((chunk) => chunk.life > 0);
    blocks.forEach(updatePile);
    updateBalls();

    frame = requestAnimationFrame(tick);
  };

  // What can be grabbed at a viewport point
  const grabbable = (x: number, y: number) => {
    const px = x + window.scrollX;
    const py = y + window.scrollY;
    const ball = [...balls].reverse().find((b) => b.vx === undefined && Math.hypot(px - b.x, py - b.y) <= b.r + 6);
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
  const observer = new ResizeObserver(() => {
    measured = -Infinity;
  });
  observer.observe(page);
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
    observer.disconnect();
    layer.remove();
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
