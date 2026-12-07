import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, type Mesh, MeshStandardMaterial, Quaternion, ShaderMaterial, type Texture, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Chapter, World } from "@/content";
import { BASE, type Niche } from "@/lib/enfilade";
import { UP, smooth } from "@/lib/path";
import { bronze, flicker } from "../baked";
import { photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, rightOf, useDevelop, uvVertex, wrap } from "./common";

const MAX_W = 0.92;
const MAX_H = 1.16;
const LEDGE = 1.0;
const PLATE_W = 0.84;
const PLATE_H = 0.62;
// where the easel and the lectern stand, sideways from the niche's centre: far enough apart that
// the widest frame and the plate never cross, even seen at an angle
const EASEL_X = 0.62;
// the front legs lean in to meet the mast here
const MAST_TOP = 2.42;
const PLATE_X = -0.92;

// the frame's moulding in section, from the sight edge out: (d outward, z forward). A lip, a bead,
// a cove, the rounded top and an outer bead, swept round the picture with mitred corners
const PROFILE: [number, number][] = [
  [0, -0.02], [0, 0.012], [0.006, 0.024], [0.016, 0.03], [0.026, 0.026], [0.03, 0.018],
  [0.042, 0.012], [0.056, 0.014], [0.068, 0.024], [0.078, 0.04], [0.09, 0.055], [0.104, 0.064],
  [0.118, 0.066], [0.13, 0.06], [0.138, 0.05], [0.142, 0.038], [0.15, 0.036], [0.158, 0.03],
  [0.162, 0.018], [0.162, -0.03], [0.004, -0.03],
];
const MOULDING = PROFILE.reduce((m, [d]) => Math.max(m, d), 0);

function frameGeometry(w: number, h: number) {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const outward = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  // one normal per segment of the section; a vertex shares its neighbour's only where the turn is gentle
  const seg = PROFILE.slice(1).map(([d, z], j) => {
    const [d0, z0] = PROFILE[j];
    const l = Math.hypot(d - d0, z - z0) || 1;
    return [-(z - z0) / l, (d - d0) / l];
  });
  const vn = (j: number, end: 0 | 1) => {
    const a = seg[j];
    const b = seg[j + (end ? 1 : -1)];
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.75) return a;
    const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const at = (c: number[], d: number, z: number) => [c[0] * (w / 2 + d), c[1] * (h / 2 + d), z];
  for (let i = 0; i < 4; i++) {
    const c0 = corners[i], c1 = corners[(i + 1) % 4], o = outward[i];
    for (let j = 0; j < seg.length; j++) {
      const [da, za] = PROFILE[j], [db, zb] = PROFILE[j + 1];
      const quad = [at(c0, da, za), at(c1, da, za), at(c1, db, zb), at(c0, db, zb)];
      const n = [vn(j, 0), vn(j, 0), vn(j, 1), vn(j, 1)].map(([nd, nz]) => [o[0] * nd, o[1] * nd, nz]);
      // wind each quad to face along its section normal
      const e1 = quad[1].map((v, k) => v - quad[0][k]), e2 = quad[3].map((v, k) => v - quad[0][k]);
      const cz = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const s0 = seg[j], want = [o[0] * s0[0], o[1] * s0[0], s0[1]];
      const order = cz[0] * want[0] + cz[1] * want[1] + cz[2] * want[2] > 0 ? [0, 1, 3, 1, 2, 3] : [0, 3, 1, 1, 3, 2];
      for (const k of order) {
        pos.push(...quad[k]);
        nor.push(...n[k]);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.translate(0, h / 2, 0);
  g.computeBoundingSphere();
  return g;
}

// a square leg that narrows towards its top
function legGeometry(len: number, bottom: number, top: number) {
  const g = new CylinderGeometry(top / Math.SQRT2, bottom / Math.SQRT2, len, 4, 1);
  g.rotateY(Math.PI / 4);
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

const wood = new MeshStandardMaterial({ color: "#5a341c", roughness: 0.6, metalness: 0.02 });
const LEG = legGeometry(2.4, 0.07, 0.045);
const BACK_LEG = legGeometry(2.3, 0.055, 0.04);
const MAST = new RoundedBoxGeometry(0.06, 1, 0.045, 2, 0.008);
const LEDGE_BOARD = new RoundedBoxGeometry(1.12, 0.045, 0.2, 2, 0.01);
const LEDGE_LIP = new RoundedBoxGeometry(1.12, 0.05, 0.022, 2, 0.008);
const RAIL = new RoundedBoxGeometry(1.06, 0.04, 0.035, 2, 0.008);
const CLAMP = new RoundedBoxGeometry(0.2, 0.05, 0.1, 2, 0.01);
// gilding lit by the room's fire from above and the left: its bevels catch the light and the hollows go brown
const gilt = new ShaderMaterial({
  uniforms: { uFlicker: flicker },
  vertexShader: /* glsl */ `
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vP;
    void main() {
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
    ${grainGlsl}
    void main() {
      vec3 n = normalize(vN);
      vec3 l = normalize(vec3(-0.5, 0.7, 0.5));
      float diff = max(dot(n, l), 0.0);
      float spec = pow(max(dot(reflect(-l, n), vV), 0.0), 18.0);
      vec3 c = vec3(0.05, 0.028, 0.006) + vec3(0.32, 0.18, 0.035) * diff * diff * 1.6 + vec3(0.85, 0.58, 0.2) * spec;
      // worn gilding: the gold rubbed thin in places, a little texture of the gesso under it
      c *= 0.82 + 0.3 * noise(vP.xy * 70.0) * noise(vP.xy * 9.0 + 3.0);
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

const velvetMaterial = () =>
  new ShaderMaterial({
    uniforms: { uFall: { value: 0 }, uFlicker: flicker },
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uFall;
      varying vec2 vUv;
      varying float vFold;
      void main() {
        vUv = uv;
        vec3 p = position;
        float drop = uFall * 1.1;
        p.y -= drop * (0.6 + 0.4 * uv.y);
        p.z += sin(uv.x * 18.0 + uv.y * 2.0) * 0.02 * (1.0 + uFall * 3.0) + uFall * 0.06;
        vFold = sin(uv.x * 18.0 + uv.y * 2.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFall;
      uniform float uFlicker;
      varying vec2 vUv;
      varying float vFold;
      void main() {
        vec3 c = vec3(0.32, 0.03, 0.04) * (0.65 + 0.35 * vFold * vFold) * (0.85 + 0.1 * uFlicker);
        float a = 1.0 - smoothstep(0.7, 1.0, uFall);
        gl_FragColor = vec4(c, a);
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
  const velvet = useMemo(() => velvetMaterial(), []);
  const plate = useMemo(() => brassMaterial(plateText(chapter, world, index)), [chapter, world, index]);
  useEffect(() => () => {
    picture.dispose();
    velvet.dispose();
    plate.dispose();
  }, [picture, velvet, plate]);

  const place = useMemo(() => {
    const look = camera.clone().sub(n.face).setY(0).normalize();
    const right = rightOf(look.clone().negate());
    const at = n.face.clone().addScaledVector(n.normal, 1.3).addScaledVector(right, EASEL_X).setY(BASE);
    const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, UP, look));
    const plateAt = at.clone().addScaledVector(right, PLATE_X - EASEL_X).addScaledVector(look, 0.25);
    return { at, q, plateAt };
  }, [n, camera]);

  const frame = useRef<Mesh>(null);
  const size = useRef("");
  const picMesh = useRef<Mesh>(null);
  const linerMesh = useRef<Mesh>(null);
  const clamp = useRef<Mesh>(null);
  const mast = useRef<Mesh>(null);
  const cloth = useRef<Mesh>(null);
  const develop = useDevelop(index, 3.2);
  useFrame(() => {
    const [w, h] = fit(aspectOf(photo), MAX_W, MAX_H);
    picMesh.current?.scale.set(w, h, 1);
    cloth.current?.scale.set(w + 2 * MOULDING + 0.06, h + 2 * MOULDING + 0.06, 1);
    const f = frame.current;
    const key = `${w.toFixed(3)}x${h.toFixed(3)}`;
    if (f && size.current !== key) {
      size.current = key;
      f.geometry.dispose();
      f.geometry = frameGeometry(w, h);
    }
    linerMesh.current?.scale.set(w + 0.02, h + 0.02, 1);
    // the clamp comes down onto the frame's top edge; the mast runs from the ledge up past it
    const top = LEDGE + h + MOULDING;
    if (clamp.current) clamp.current.position.y = top + 0.02;
    if (mast.current) {
      const len = Math.max(top + 0.12, MAST_TOP) - (LEDGE - 0.2);
      mast.current.scale.y = len;
      mast.current.position.y = LEDGE - 0.2 + len / 2;
    }
    if (linerMesh.current) linerMesh.current.position.y = h / 2;
    if (picMesh.current) picMesh.current.position.y = h / 2;
    if (cloth.current) cloth.current.position.y = h / 2;
    velvet.uniforms.uFall.value = smooth(0, 0.55, develop.current);
    plate.uniforms.uReveal.value = smooth(0.35, 1, develop.current);
  });

  return (
    <>
      <group position={place.at} quaternion={place.q}>
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={LEG} position={[s * 0.31, 1.19, -0.1]} rotation-z={s * 0.2} rotation-x={-0.03} material={wood} />
        ))}
        <mesh geometry={BACK_LEG} position={[0, 1.08, -0.52]} rotation-x={0.34} material={wood} />
        <mesh ref={mast} geometry={MAST} position-z={-0.075} material={wood} />
        <mesh geometry={RAIL} position={[0, 0.42, -0.05]} material={wood} />
        <group position={[0, LEDGE - MOULDING - 0.0225, 0.0]}>
          <mesh geometry={LEDGE_BOARD} material={wood} />
          <mesh geometry={LEDGE_LIP} position={[0, 0.03, 0.09]} material={wood} />
        </group>
        <mesh ref={clamp} geometry={CLAMP} position-z={-0.01} material={wood} />
        <group position={[0, LEDGE, 0]}>
          <mesh ref={frame} material={gilt}>
            <boxGeometry args={[0.01, 0.01, 0.01]} />
          </mesh>
          <mesh ref={linerMesh} position-z={-0.012} material={liner}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh ref={picMesh} position-z={-0.004} material={picture}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh ref={cloth} position-z={0.09} material={velvet} renderOrder={2}>
            <planeGeometry args={[1, 1, 24, 16]} />
          </mesh>
        </group>
      </group>
      <group position={place.plateAt} quaternion={place.q}>
        <mesh position-y={0.52} material={bronze}>
          <cylinderGeometry args={[0.035, 0.05, 1.04, 12]} />
        </mesh>
        <mesh position-y={0.02} material={bronze}>
          <cylinderGeometry args={[0.2, 0.24, 0.04, 24]} />
        </mesh>
        <group position-y={1.12} rotation-x={-0.45}>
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
