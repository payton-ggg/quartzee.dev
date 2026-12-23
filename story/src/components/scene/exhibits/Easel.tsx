import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  type BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  ExtrudeGeometry,
  LatheGeometry,
  Matrix4,
  type Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  type Texture,
  Vector2,
  Vector3,
  type Group,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Chapter, World } from "@/content";
import { BASE, type Niche } from "@/lib/enfilade";
import { UP, smooth, frame as layout } from "@/lib/path";
import { bronze, flicker } from "../baked";
import { photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, rightOf, useDevelop, uvVertex, wrap } from "./common";

const MAX_W = 0.95;
const MAX_H = 1.2;
const LEDGE = 0.95;
const PLATE_W = 1.1;
const PLATE_H = 0.8;

// one moulding of the frame: a ring from `inner` to `outer` beyond the picture's edge, standing out `depth`
function moulding(w: number, h: number, inner: number, outer: number, depth: number, bevel: number, z: number) {
  const o = new Shape();
  o.moveTo(-w / 2 - outer, -outer).lineTo(w / 2 + outer, -outer).lineTo(w / 2 + outer, h + outer).lineTo(-w / 2 - outer, h + outer).closePath();
  const hole = new Path();
  hole.moveTo(-w / 2 - inner, -inner).lineTo(-w / 2 - inner, h + inner).lineTo(w / 2 + inner, h + inner).lineTo(w / 2 + inner, -inner).closePath();
  o.holes.push(hole);
  const g = new ExtrudeGeometry(o, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 1 });
  g.translate(0, 0, z);
  return g;
}

function rosette(x: number, y: number, z: number, r: number) {
  const g = new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  g.rotateX(Math.PI / 2);
  g.scale(1, 1, 0.55);
  g.translate(x, y, z);
  return g;
}

function tone(g: BufferGeometry, k: number) {
  g.setAttribute("aTone", new Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(k), 1));
  return g;
}

const M = 0.15;
function frameGeometry(w: number, h: number) {
  // the sight edge by the picture, a broad cove sunk in shadow, and a raised bead round the outside
  const parts: BufferGeometry[] = [
    tone(moulding(w, h, 0, 0.03, 0.035, 0.01, -0.01), 1.1),
    tone(moulding(w, h, 0.025, 0.11, 0.012, 0.022, -0.03), 0.62),
    tone(moulding(w, h, 0.105, M - 0.015, 0.045, 0.014, -0.04), 1.0),
  ];
  for (const sx of [-1, 1]) {
    for (const [y, big] of [[-0.068, 0], [h + 0.068, 1]] as const) {
      parts.push(rosette(sx * (w / 2 + 0.068), y, 0.012, big ? 0.04 : 0.034));
    }
    parts.push(rosette(sx * (w / 2 + 0.068), h / 2, 0.01, 0.024));
  }
  // a crest at the top: a large boss flanked by two small ones
  parts.push(rosette(0, h + 0.068, 0.02, 0.055), rosette(-0.11, h + 0.068, 0.012, 0.026), rosette(0.11, h + 0.068, 0.012, 0.026));
  parts.push(rosette(0, -0.068, 0.012, 0.03));
  for (const g of parts) {
    g.deleteAttribute("uv");
    if (!g.getAttribute("aTone")) tone(g, 1.25);
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

function backGeometry(w: number, h: number) {
  return moulding(w, h, 0.02, M - 0.02, 0.05, 0.005, -0.1);
}

function woodTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#9a6238";
  ctx.fillRect(0, 0, 64, 512);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 64;
    ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? "40,18,6" : "190,130,80"},${0.25 + Math.random() * 0.35})`;
    ctx.lineWidth = 0.6 + Math.random() * 2.4;
    ctx.beginPath();
    for (let y = 0; y <= 512; y += 16) ctx.lineTo(x + Math.sin(y * 0.02 + i) * 2.5, y);
    ctx.stroke();
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

const lathe = (pts: [number, number][], segs = 24) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), segs);
// a turned post for the plate, with rings at the foot and a collar under the plate
const POST = lathe([[0, 0], [0.24, 0], [0.24, 0.025], [0.21, 0.04], [0.2, 0.05], [0.1, 0.07], [0.085, 0.1], [0.06, 0.12],
  [0.045, 0.16], [0.06, 0.18], [0.04, 0.2], [0.032, 0.9], [0.05, 0.93], [0.06, 0.96], [0.04, 0.99], [0, 1.0]]);
const SHOE = lathe([[0, 0], [0.045, 0], [0.05, 0.03], [0.04, 0.07], [0.034, 0.09], [0, 0.09]], 12);

const wood = new MeshStandardMaterial({ color: "#d0a888", roughness: 0.45, metalness: 0.05 });
// gilding lit by the room's fire from above and the left: its bevels catch the light and the hollows go brown
const gilt = new ShaderMaterial({
  uniforms: { uFlicker: flicker },
  vertexShader: /* glsl */ `
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vP;
    attribute float aTone;
    varying float vTone;
    void main() {
      vTone = aTone;
      vP = position;
      vN = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uFlicker;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vP;
    varying float vTone;
    ${grainGlsl}
    void main() {
      vec3 n = normalize(vN);
      vec3 l = normalize(vec3(-0.5, 0.7, 0.5));
      float diff = max(dot(n, l), 0.0);
      float spec = pow(max(dot(reflect(-l, n), vV), 0.0), 18.0);
      vec3 c = vec3(0.05, 0.028, 0.006) + vec3(0.32, 0.18, 0.035) * diff * diff * 1.6 + vec3(0.85, 0.58, 0.2) * spec;
      // worn gilding: the gold rubbed thin in places, a little texture of the gesso under it
      c *= 0.82 + 0.3 * noise(vP.xy * 70.0) * noise(vP.xy * 9.0 + 3.0);
      c *= vTone;
      gl_FragColor = vec4(c * (0.85 + 0.15 * uFlicker), 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const liner = new MeshStandardMaterial({ color: "#140806", roughness: 0.9 });

const pictureMaterial = (map: Texture) =>
  new ShaderMaterial({
    uniforms: { uMap: { value: map }, uFlicker: flicker },
    vertexShader: uvVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uFlicker;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb * vec3(1.04, 0.95, 0.8);
        float vig = 1.0 - 0.35 * pow(length(vUv - 0.5) * 1.3, 2.0);
        gl_FragColor = vec4(c * vig * (0.86 + 0.1 * uFlicker), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

function plateText(chapter: Chapter, world: World, index: number) {
  const W = 1024;
  const H = Math.round(W * (PLATE_H / PLATE_W));
  return canvasTexture(W, H, (ctx) => {
    const { serif, sans } = fonts();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    let y = 110;
    ctx.font = `500 22px ${sans}`;
    ctx.letterSpacing = "6px";
    ctx.fillText(kicker(chapter, world, index), W / 2, y);
    ctx.letterSpacing = "2px";
    y += 96;
    ctx.font = `italic 600 84px ${serif}`;
    for (const l of wrap(ctx, chapter.title, W * 0.8)) {
      ctx.fillText(l, W / 2, y);
      y += 78;
    }
    ctx.font = `italic 400 36px ${serif}`;
    ctx.fillText(chapter.years, W / 2, y);
    y += 70;
    ctx.letterSpacing = "0px";
    ctx.font = `600 40px ${serif}`;
    for (const l of wrap(ctx, chapter.body, W * 0.78)) {
      ctx.fillText(l, W / 2, y);
      y += 52;
    }
  });
}

const brassMaterial = (mask: Texture) =>
  new ShaderMaterial({
    uniforms: { uMask: { value: mask }, uReveal: { value: 0 }, uFlicker: flicker },
    vertexShader: uvVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMask;
      uniform float uReveal;
      uniform float uFlicker;
      varying vec2 vUv;
      ${grainGlsl}
      void main() {
        vec3 brass = vec3(0.3, 0.17, 0.045) * (0.92 + 0.08 * noise(vec2(vUv.x * 4.0, vUv.y * 160.0)));
        brass *= 0.7 + 0.35 * (1.0 - vUv.y) + 0.08 * uFlicker;
        float bevel = smoothstep(0.0, 0.025, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        brass *= 0.75 + 0.25 * bevel;
        float m = texture2D(uMask, vUv).a;
        float lip = clamp(m - texture2D(uMask, vUv + vec2(0.0012, -0.0016)).a, 0.0, 1.0);
        float shown = smoothstep(0.0, 0.06, uReveal * 1.2 - abs(vUv.x - 0.5) * 2.0 * 0.2 - (1.0 - vUv.y));
        brass = mix(brass, vec3(0.03, 0.015, 0.005), m * shown * 0.95) + vec3(0.45, 0.3, 0.1) * lip * shown;
        gl_FragColor = vec4(brass, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

export function Easel({ n, world, chapter, index, camera }: { n: Niche; world: World; chapter: Chapter; index: number; camera: Vector3 }) {
  const photo = useMemo(() => photoTexture(chapter, index), [chapter, index]);
  const picture = useMemo(() => pictureMaterial(photo), [photo]);
  const plate = useMemo(() => brassMaterial(plateText(chapter, world, index)), [chapter, world, index]);
  useEffect(() => () => {
    picture.dispose();
    plate.dispose();
  }, [picture, plate]);

  const place = useMemo(() => {
    const look = camera.clone().sub(n.face).setY(0).normalize();
    const right = rightOf(look.clone().negate());
    const at = n.face.clone().addScaledVector(n.normal, 1.3).addScaledVector(right, 0.55).setY(BASE);
    const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, UP, look));
    const plateAt = at.clone().addScaledVector(right, -1.6).addScaledVector(look, 0.2);
    return { at, q, plateAt };
  }, [n, camera]);

  useMemo(() => {
    if (!wood.map) {
      wood.map = woodTexture();
      wood.needsUpdate = true;
    }
  }, []);
  const frame = useRef<Mesh>(null);
  const back = useRef<Mesh>(null);
  const clamp = useRef<Mesh>(null);
  const size = useRef("");
  const picMesh = useRef<Mesh>(null);
  const linerMesh = useRef<Mesh>(null);
  const develop = useDevelop(index, 3.2);
  const side = useRef<Group>(null);
  useFrame(() => {
    // on an upright phone the words are in the card below, and the plate would only be cut off
    if (side.current) side.current.visible = layout.portrait < 0.5;
    const [w, h] = fit(aspectOf(photo), MAX_W, MAX_H);
    picMesh.current?.scale.set(w, h, 1);
    const f = frame.current;
    const key = `${w.toFixed(3)}x${h.toFixed(3)}`;
    if (f && size.current !== key) {
      size.current = key;
      f.geometry.dispose();
      f.geometry = frameGeometry(w, h);
      if (back.current) {
        back.current.geometry.dispose();
        back.current.geometry = backGeometry(w, h);
      }
    }
    if (clamp.current) clamp.current.position.y = LEDGE + h + M + 0.03;
    linerMesh.current?.scale.set(w + 0.06, h + 0.06, 1);
    if (linerMesh.current) linerMesh.current.position.y = h / 2;
    if (picMesh.current) picMesh.current.position.y = h / 2;
    plate.uniforms.uReveal.value = smooth(0.1, 0.8, develop.current);
  });

  return (
    <>
      <group position={place.at} quaternion={place.q}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.5, 0, -0.16]} rotation-z={s * 0.1}>
            <mesh position-y={1.47} material={wood}>
              <boxGeometry args={[0.07, 2.94, 0.055]} />
            </mesh>
            <mesh position={[s * 0.003, 2.94, 0]} rotation-x={Math.PI / 2} material={wood}>
              <cylinderGeometry args={[0.045, 0.045, 0.075, 16]} />
            </mesh>
            <mesh geometry={SHOE} material={bronze} scale={[1, 1, 0.75]} />
          </group>
        ))}
        {/* a headpiece joining the tops of the legs, with a brass finial */}
        <mesh position={[0, 2.72, -0.16]} material={wood}>
          <boxGeometry args={[0.56, 0.09, 0.06]} />
        </mesh>
        <mesh position={[0, 2.8, -0.16]} material={bronze}>
          <sphereGeometry args={[0.04, 16, 8]} />
        </mesh>
        {/* the mast the frame hangs from, and its clamp on the top of the frame */}
        <mesh position={[0, 1.85, -0.11]} material={wood}>
          <boxGeometry args={[0.08, 2.0, 0.05]} />
        </mesh>
        <mesh ref={clamp} position={[0, 2.5, -0.04]} material={wood}>
          <boxGeometry args={[0.16, 0.09, 0.14]} />
        </mesh>
        <mesh position={[0, 0.36, -0.16]} material={wood}>
          <boxGeometry args={[0.98, 0.05, 0.045]} />
        </mesh>
        <mesh position={[0, 1.37, -0.55]} rotation-x={0.27} material={wood}>
          <boxGeometry args={[0.06, 2.85, 0.05]} />
        </mesh>
        <mesh position={[0, 0.02, -0.93]} material={bronze} geometry={SHOE} />
        {/* the ledge: a tray with a lip at the front, on brass brackets */}
        <mesh position={[0, LEDGE - M - 0.023, 0]} material={wood}>
          <boxGeometry args={[1.12, 0.045, 0.24]} />
        </mesh>
        <mesh position={[0, LEDGE - M + 0.005, 0.11]} material={wood}>
          <boxGeometry args={[1.12, 0.06, 0.03]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.42, LEDGE - M - 0.09, -0.12]} rotation-x={-0.6} material={bronze}>
            <boxGeometry args={[0.03, 0.12, 0.02]} />
          </mesh>
        ))}
        <group position={[0, LEDGE, 0.03]}>
          <mesh ref={frame} material={gilt}>
            <boxGeometry args={[0.01, 0.01, 0.01]} />
          </mesh>
          <mesh ref={back} material={wood}>
            <boxGeometry args={[0.01, 0.01, 0.01]} />
          </mesh>
          <mesh ref={linerMesh} position-z={-0.005} material={liner}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh ref={picMesh} position-z={0.01} material={picture}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        </group>
      </group>
      <group ref={side} position={place.plateAt} quaternion={place.q}>
        <mesh geometry={POST} material={bronze} />
        <group position-y={1.08} rotation-x={-0.45}>
          <mesh position-z={-0.012} material={bronze}>
            <boxGeometry args={[PLATE_W + 0.06, PLATE_H + 0.06, 0.02]} />
          </mesh>
          <mesh material={plate}>
            <planeGeometry args={[PLATE_W, PLATE_H]} />
          </mesh>
        </group>
      </group>
    </>
  );
}
