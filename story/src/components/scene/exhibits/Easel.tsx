import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, Matrix4, type Mesh, Quaternion, ShaderMaterial, type Texture, Vector3 } from "three";
import type { Chapter, World } from "@/content";
import { BASE, type Niche } from "@/lib/enfilade";
import { UP, smooth } from "@/lib/path";
import { bronze, flicker, gold } from "../baked";
import { photoTexture } from "../photo";
import { aspectOf, canvasTexture, fit, fonts, grainGlsl, kicker, rightOf, useDevelop, uvVertex, wrap } from "./common";

/*
 * Business's chapter: the photo, framed in gold, on an easel in front of
 * the niche, under a velvet cloth that slides away; the text is engraved on a
 * brass plate on a stand to its left.
 */
const MAX_W = 1.2;
const MAX_H = 1.5;
const LEDGE = 0.95;
const PLATE_W = 1.0;
const PLATE_H = 0.74;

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
        // it slides down and bunches at the foot of the frame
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

/** Engraving on brass: the letters are cut, dark, with a bright lip where the light catches them. */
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
    ctx.font = `italic 500 76px ${serif}`;
    for (const l of wrap(ctx, chapter.title, W * 0.8)) {
      ctx.fillText(l, W / 2, y);
      y += 78;
    }
    ctx.font = `italic 400 36px ${serif}`;
    ctx.fillText(chapter.years, W / 2, y);
    y += 70;
    ctx.letterSpacing = "0px";
    ctx.font = `500 34px ${serif}`;
    for (const l of wrap(ctx, chapter.body, W * 0.78)) {
      ctx.fillText(l, W / 2, y);
      y += 46;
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
        vec3 brass = vec3(0.3, 0.17, 0.045) * (0.8 + 0.2 * noise(vec2(vUv.x * 4.0, vUv.y * 160.0)));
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

  // the easel stands out in front of the niche, turned to the visitor; the plate on its stand to their right
  const place = useMemo(() => {
    const look = camera.clone().sub(n.face).setY(0).normalize();
    const right = rightOf(look.clone().negate());
    const at = n.face.clone().addScaledVector(n.normal, 1.3).addScaledVector(right, 0.45).setY(BASE);
    const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, UP, look));
    const plateAt = at.clone().addScaledVector(right, -1.25).addScaledVector(look, 0.2);
    return { at, q, plateAt };
  }, [n, camera]);

  const frame = useRef<Group>(null);
  const picMesh = useRef<Mesh>(null);
  const cloth = useRef<Mesh>(null);
  const develop = useDevelop(index, 3.2);
  useFrame(() => {
    const [w, h] = fit(aspectOf(photo), MAX_W, MAX_H);
    picMesh.current?.scale.set(w, h, 1);
    cloth.current?.scale.set(w + 0.24, h + 0.24, 1);
    const f = frame.current;
    if (f) {
      // the gold moulding: left, right, top, bottom
      const [l, r, t, b] = f.children;
      l.position.set(-w / 2 - 0.06, h / 2, 0);
      r.position.set(w / 2 + 0.06, h / 2, 0);
      l.scale.y = r.scale.y = h + 0.24;
      t.position.set(0, h + 0.06, 0);
      b.position.set(0, -0.06, 0);
      t.scale.x = b.scale.x = w + 0.24;
    }
    if (picMesh.current) picMesh.current.position.y = h / 2;
    if (cloth.current) cloth.current.position.y = h / 2;
    velvet.uniforms.uFall.value = smooth(0, 0.55, develop.current);
    plate.uniforms.uReveal.value = smooth(0.35, 1, develop.current);
  });

  return (
    <>
      <group position={place.at} quaternion={place.q}>
        {/* the easel: two splayed front legs, one behind, a ledge */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.42, 1.15, -0.05]} rotation-z={s * 0.12} rotation-x={-0.06} material={bronze}>
            <boxGeometry args={[0.05, 2.35, 0.05]} />
          </mesh>
        ))}
        <mesh position={[0, 1.05, -0.45]} rotation-x={0.32} material={bronze}>
          <boxGeometry args={[0.05, 2.2, 0.05]} />
        </mesh>
        <mesh position={[0, LEDGE - 0.04, 0.02]} material={bronze}>
          <boxGeometry args={[1.0, 0.05, 0.14]} />
        </mesh>
        <group position={[0, LEDGE, 0.03]}>
          <group ref={frame}>
            <mesh material={gold}>
              <boxGeometry args={[0.12, 1, 0.09]} />
            </mesh>
            <mesh material={gold}>
              <boxGeometry args={[0.12, 1, 0.09]} />
            </mesh>
            <mesh material={gold}>
              <boxGeometry args={[1, 0.12, 0.09]} />
            </mesh>
            <mesh material={gold}>
              <boxGeometry args={[1, 0.12, 0.09]} />
            </mesh>
          </group>
          <mesh ref={picMesh} position-z={0.01} material={picture}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh ref={cloth} position-z={0.07} material={velvet} renderOrder={2}>
            <planeGeometry args={[1, 1, 24, 16]} />
          </mesh>
        </group>
      </group>
      {/* the brass plate on its own stand, tipped back to be read */}
      <group position={place.plateAt} quaternion={place.q}>
        <mesh position-y={0.5} material={bronze}>
          <cylinderGeometry args={[0.035, 0.05, 1.0, 12]} />
        </mesh>
        <mesh position-y={0.02} material={bronze}>
          <cylinderGeometry args={[0.2, 0.24, 0.04, 24]} />
        </mesh>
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
