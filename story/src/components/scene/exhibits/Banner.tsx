import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { DoubleSide, type Group, LoadingManager, RepeatWrapping, SRGBColorSpace, TextureLoader, ExtrudeGeometry, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Shape, type Texture, Vector2, Vector3 } from "three";
import type { Chapter, World } from "@/content";
import { BASE, HALL_FIRES, clearSide, type Niche } from "@/lib/enfilade";
import { UP, smooth, frame as layout } from "@/lib/path";
import { STONE_GLSL, bronze, flicker } from "../baked";
import { photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, rightOf, useDevelop, wrap } from "./common";

const BANNER_W = 1.7;
const BANNER_H = 2.5;

function bannerMaterial(map: Texture) {
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uPhoto: { value: new Vector2(0.8, 0.8) },
      uUnfurl: { value: 0 },
      uTime: { value: 0 },
      uFlicker: flicker,
    },
    side: DoubleSide,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uUnfurl;
      uniform float uTime;
      varying vec2 vUv;
      varying float vShade;
      void main() {
        vUv = uv;
        vec3 p = position;
        float down = 1.0 - uv.y;
        p.y = ${(BANNER_H / 2).toFixed(3)} - down * ${BANNER_H.toFixed(3)} * uUnfurl;
        float wave = sin(uv.y * 5.0 - uTime * 1.3 + uv.x * 1.5) * 0.5 + sin(uv.y * 9.0 - uTime * 2.1) * 0.25;
        p.z += wave * 0.035 * down * uUnfurl;
        float fold = sin(uv.x * 14.0 + 0.6) * 0.5 + sin(uv.x * 23.0 + 2.0) * 0.25;
        p.z += fold * 0.03 * (0.4 + 0.6 * down) * uUnfurl;
        vShade = 0.55 + 0.25 * cos(uv.x * 14.0 + 0.6) + 0.12 * cos(uv.x * 23.0 + 2.0) + 0.12 * cos(uv.y * 5.0 - uTime * 1.3 + uv.x * 1.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec2 uPhoto;
      uniform float uFlicker;
      varying vec2 vUv;
      varying float vShade;
      ${grainGlsl}
      float band(float d, float a, float b) { return step(a, d) * step(d, b); }
      void main() {
        // a swallowtail hem with a gold fringe below it
        float hem = 0.12 - abs(vUv.x - 0.5) * 0.18;
        if (vUv.y < hem - 0.05) discard;
        float fringe = step(vUv.y, hem);
        if (fringe > 0.5 && fract(vUv.x * 70.0) > 0.55) discard;
        vec3 gold = vec3(0.36, 0.22, 0.06) * (0.8 + 0.35 * noise(vUv * vec2(300.0, 40.0)));
        vec3 crimson = vec3(0.09, 0.008, 0.006);
        // velvet: dark in the hollows of the folds, a soft sheen on their crowns
        vec3 cloth = crimson * (0.45 + 0.7 * vShade) + vec3(0.06, 0.012, 0.008) * pow(vShade, 6.0);
        float weave = 0.92 + 0.08 * (step(0.5, fract(vUv.x * 380.0)) + step(0.5, fract(vUv.y * 520.0))) * 0.5;
        cloth *= weave;
        // embroidered border: two gold lines with a row of squares between them
        float dx = min(vUv.x, 1.0 - vUv.x) * 1.7;
        float dy = 1.0 - vUv.y;
        float d = min(dx, dy);
        float key = step(0.62, fract((dx < dy ? vUv.y * 2.5 : vUv.x * 1.7) * 14.0));
        float trim = band(d, 0.038, 0.044) + band(d, 0.082, 0.088) + band(d, 0.054, 0.072) * key;
        // and along the hem
        float h = vUv.y - hem;
        trim += band(h, 0.03, 0.036) + band(h, 0.048, 0.066) * step(0.62, fract(vUv.x * 22.0));
        vec2 p = (vUv - vec2(0.5, 0.56)) / uPhoto + 0.5;
        float inside = step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
        vec2 q = abs(p - 0.5) - 0.5;
        float frameLine = (1.0 - inside) * step(max(q.x * uPhoto.x, q.y * uPhoto.y), 0.012);
        vec3 photo = texture2D(uMap, clamp(p, 0.0, 1.0)).rgb * vec3(0.78, 0.66, 0.52) * (0.75 + 0.3 * vShade) * weave;
        vec3 c = mix(cloth, gold * (0.7 + 0.5 * vShade), clamp(trim + frameLine + fringe, 0.0, 1.0));
        c = mix(c, photo, inside);
        c *= 0.75 + 0.15 * uFlicker + 0.2 * vUv.y;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function steleText(chapter: Chapter, world: World, index: number) {
  const W = 768;
  const H = 1408;
  return canvasTexture(W, H, (ctx) => {
    const { serif } = fonts();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    const cx = W / 2;
    let y = 170;
    ctx.font = `500 30px ${serif}`;
    ctx.letterSpacing = "8px";
    ctx.fillText(kicker(chapter, world, index), cx, y);
    y += 130;
    ctx.font = `600 84px ${serif}`;
    ctx.letterSpacing = "10px";
    for (const l of wrap(ctx, chapter.title.toUpperCase(), W * 0.82)) {
      ctx.fillText(l, cx, y);
      y += 92;
    }
    ctx.letterSpacing = "6px";
    ctx.font = `500 40px ${serif}`;
    ctx.fillText(chapter.years.toUpperCase(), cx, y + 10);
    y += 90;
    ctx.fillRect(cx - 60, y, 120, 4);
    y += 80;
    ctx.letterSpacing = "1px";
    ctx.font = `600 42px ${serif}`;
    for (const l of wrap(ctx, chapter.body, W * 0.86)) {
      ctx.fillText(l, cx, y);
      y += 56;
    }
  });
}

// loaded apart from the preloader, which must not be told about it mid-render
const MARBLE: { tex: Texture | null } = { tex: null };
const FIRES = HALL_FIRES.map((f) => f.clone().setY(f.y + BASE));

// the same stone as the walls, tiled in world space, lit by the nearest braziers
function stoneMaterial(mask: Texture | null, marble: Texture) {
  return new ShaderMaterial({
    uniforms: {
      uMask: { value: mask },
      uReveal: { value: mask ? 0 : 1 },
      uFlicker: flicker,
      uHasMask: { value: mask ? 1 : 0 },
      uStone0: { value: marble },
      uStone1: { value: marble },
      uFires: { value: FIRES },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMask;
      uniform float uReveal;
      uniform float uFlicker;
      uniform float uHasMask;
      uniform vec3 uFires[${FIRES.length}];
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      ${grainGlsl}
      ${STONE_GLSL}
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 stoneC = stone(1.0, vWorld * 0.8, n);
        float lit = 0.0, sum = 0.0;
        for (int i = 0; i < ${FIRES.length}; i++) {
          vec3 l = uFires[i] - vWorld;
          float w = 1.0 / dot(l, l);
          lit += w * max(dot(n, normalize(l)), 0.0);
          sum += w;
        }
        lit /= sum;
        float sky = 0.5 + 0.5 * n.y;
        vec3 stone = stoneC * vec3(1.0, 0.78, 0.55) * (0.19 + 0.52 * lit + 0.08 * sky) * (0.92 + 0.08 * uFlicker);
        if (uHasMask > 0.5) {
          float m = texture2D(uMask, vUv).a;
          // the fire is up and to the side: the cut's upper edge is in shadow, its lower edge catches the light
          float up = texture2D(uMask, vUv + vec2(-0.0015, 0.0012)).a;
          float cut = m * smoothstep(0.0, 0.05, uReveal * 1.15 - (1.0 - vUv.y) + noise(vUv * 40.0) * 0.04);
          float edge = clamp(m - up, -1.0, 1.0);
          stone *= 1.0 - cut * (0.84 + 0.14 * max(0.0, -edge));
          stone += cut * max(0.0, edge) * vec3(0.12, 0.08, 0.04);
        }
        gl_FragColor = vec4(stone, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function Banner({ n, world, chapter, index, camera }: { n: Niche; world: World; chapter: Chapter; index: number; camera: Vector3 }) {
  const into = useMemo(() => n.normal.clone().negate(), [n]);
  const right = useMemo(() => rightOf(into), [into]);
  const photo = useMemo(() => photoTexture(chapter, index), [chapter, index]);
  const cloth = useMemo(() => bannerMaterial(photo), [photo]);
  const geometry = useMemo(() => new PlaneGeometry(BANNER_W, BANNER_H, 12, 40), []);
  const text = useMemo(() => steleText(chapter, world, index), [chapter, world, index]);
  const marble = useMemo(() => {
    if (!MARBLE.tex) {
      MARBLE.tex = new TextureLoader(new LoadingManager()).load("/hall/tex_beige_wall_001.webp");
      MARBLE.tex.wrapS = MARBLE.tex.wrapT = RepeatWrapping;
      MARBLE.tex.colorSpace = SRGBColorSpace;
    }
    return MARBLE.tex;
  }, []);
  const face = useMemo(() => stoneMaterial(text, marble), [text, marble]);
  const plain = useMemo(() => stoneMaterial(null, marble), [marble]);
  const pediment = useMemo(() => {
    const t = new Shape([new Vector2(-0.54, 0), new Vector2(0.54, 0), new Vector2(0, 0.26)]);
    return new ExtrudeGeometry(t, { depth: 0.26, bevelEnabled: false });
  }, []);
  useEffect(() => () => {
    cloth.dispose();
    face.dispose();
    plain.dispose();
    geometry.dispose();
    pediment.dispose();
  }, [cloth, face, plain, geometry, pediment]);

  const rodY = BASE + 0.55 + 3.5 - 0.45;
  const bannerAt = useMemo(() => n.back.clone().addScaledVector(n.normal, 0.18).setY(rodY - BANNER_H / 2), [n, rodY]);
  const bannerRot = useMemo(() => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, UP, n.normal)), [right, n]);
  const stele = useMemo(() => {
    const at = n.face.clone().addScaledVector(right, clearSide(n) * 1.2).addScaledVector(n.normal, 1.7).setY(BASE);
    const look = camera.clone().sub(at).setY(0).normalize();
    const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(rightOf(look.clone().negate()), UP, look));
    return { at, q };
  }, [n, right, camera]);

  const develop = useDevelop(index, 3.0);
  const side = useRef<Group>(null);
  useFrame(({ clock }) => {
    // on an upright phone the words are in the card below, and the stele would only be cut off
    if (side.current) side.current.visible = layout.portrait < 0.5;
    cloth.uniforms.uTime.value = clock.elapsedTime + index * 3.3;
    cloth.uniforms.uUnfurl.value = 0.04 + 0.96 * smooth(0, 0.6, develop.current);
    const [w, h] = fit(aspectOf(photo), 0.76 * BANNER_W, 0.62 * BANNER_H);
    (cloth.uniforms.uPhoto.value as Vector2).set(w / BANNER_W, h / BANNER_H);
    face.uniforms.uReveal.value = smooth(0.3, 1, develop.current);
  });

  return (
    <>
      <group position={bannerAt} quaternion={bannerRot}>
        <mesh geometry={geometry} material={cloth} renderOrder={2} />
        <mesh position-y={BANNER_H / 2 + 0.04} rotation-z={Math.PI / 2} material={bronze}>
          <cylinderGeometry args={[0.035, 0.035, BANNER_W + 0.5, 12]} />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * (BANNER_W / 2 + 0.27), BANNER_H / 2 + 0.04, 0]} material={bronze}>
            <sphereGeometry args={[0.06, 12, 8]} />
          </mesh>
        ))}
      </group>
      <group ref={side} position={stele.at} quaternion={stele.q} scale={0.78}>
        <RoundedBox args={[1.2, 0.4, 0.5]} radius={0.018} smoothness={3} position-y={0.2} material={plain} />
        <RoundedBox args={[0.92, 1.78, 0.22]} radius={0.018} smoothness={3} position-y={0.4 + 0.95 + 0.06} material={plain} />
        <mesh position={[0, 0.4 + 0.95 + 0.06, 0.111]} material={face}>
          <planeGeometry args={[0.92, 1.78]} />
        </mesh>
        <RoundedBox args={[1.04, 0.12, 0.38]} radius={0.018} smoothness={3} position-y={0.46} material={plain} />
        <RoundedBox args={[1.04, 0.12, 0.3]} radius={0.018} smoothness={3} position-y={0.4 + 1.9 + 0.06} material={plain} />
        <mesh position={[0, 0.4 + 1.9 + 0.12, -0.13]} geometry={pediment} material={plain} />
      </group>
    </>
  );
}
