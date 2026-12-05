import {
  AdditiveBlending,
  BackSide,
  DoubleSide,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  Texture,
  TextureLoader,
} from "three";
import type { World } from "@/content";
import { SUN_DIR } from "@/lib/sun";

/* 3D simplex noise, Ashima Arts / Stefan Gustavson (MIT). */
const SIMPLEX = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

const loader = new TextureLoader();
const maps = new Map<string, Texture>();
/** One texture per map file, shared and loaded once. */
function surfaceMap(url: string) {
  let t = maps.get(url);
  if (!t) {
    t = loader.load(url);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = RepeatWrapping;
    maps.set(url, t);
  }
  return t;
}

/**
 * Monochrome planet from a real surface map: relief from the map itself plus
 * fine procedural detail for close-ups, a hard terminator and a thin rim.
 */
export function planetMaterial(world: World) {
  const { map, seed, craters, bands, albedo } = world.surface;
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: surfaceMap(map) },
      uSun: { value: SUN_DIR },
      uSeed: { value: seed },
      uCraters: { value: craters },
      uBands: { value: bands },
      uAlbedo: { value: albedo },
      uHover: { value: 0 },
      uReveal: { value: 0 },
    },
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocal;
      varying vec3 vN;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vLocal = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSun;
      uniform float uSeed;
      uniform float uCraters;
      uniform float uBands;
      uniform float uAlbedo;
      uniform float uHover;
      uniform float uReveal;
      varying vec2 vUv;
      varying vec3 vLocal;
      varying vec3 vN;
      varying vec3 vWorld;
      ${SIMPLEX}
      float fbm(vec3 p){
        float s=0.0, a=0.5;
        for(int i=0;i<4;i++){ s+=a*snoise(p); p*=2.07; a*=0.5; }
        return s;
      }
      void main() {
        float tone = texture2D(uMap, vUv).r;
        // Relief: the map's own light and dark, plus fine noise that only
        // shows up close (the map runs out of detail there).
        // Fade each octave out once it gets smaller than a pixel or so.
        float px = length(fwidth(vLocal));
        float near1 = 1.0 - smoothstep(0.004, 0.012, px);
        float near2 = 1.0 - smoothstep(0.0012, 0.004, px);
        float fine = fbm(vLocal * 40.0 + uSeed) * 0.5 * near1 + fbm(vLocal * 140.0 + uSeed) * 0.25 * near2;
        float h = tone * (1.0 - uBands) * mix(0.3, 1.0, near1) + fine * uCraters * 0.08;

        vec3 N = normalize(vN);
        vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
        float dhx = dFdx(h), dhy = dFdy(h);
        vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
        float det = dot(dpdx, r1);
        float bump = 0.38 * (1.0 - uBands * 0.9);
        vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
        vec3 Nb = normalize(abs(det) * N - bump * grad);

        // Hard terminator like a moon photograph, a faint fill and a lit rim.
        float diff = max(dot(Nb, uSun), 0.0);
        float lit = pow(diff, 0.8);
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float day = smoothstep(-0.15, 0.25, dot(N, uSun));
        float albedo = mix(0.35, 1.25, tone) * uAlbedo * (1.0 + fine * uCraters * 0.12);
        float c = albedo * lit + 0.01 + rim * day * 0.3;
        c *= 1.0 + uHover * 0.25;
        gl_FragColor = vec4(vec3(c), uReveal);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Thin atmosphere halo, brighter on the sunlit side. */
export function haloMaterial() {
  return new ShaderMaterial({
    uniforms: { uSun: { value: SUN_DIR }, uReveal: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      uniform float uReveal;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        float edge = pow(max(dot(vN, -vView), 0.0), 6.0);
        float day = smoothstep(-0.3, 0.6, dot(normalize(vN), uSun));
        float i = edge * (0.15 + day * 0.85) * uReveal;
        gl_FragColor = vec4(vec3(0.92) * i, i);
      }
    `,
    side: BackSide,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
}

/** Ring radii as multiples of the planet radius (the span of the ring map). */
export const RING_INNER = 1.24;
export const RING_OUTER = 2.33;

/**
 * Rings from a real radial map (mipmapped, so no moiré at a distance), lit
 * from the sun's side and crossed by the planet's shadow.
 */
export function ringMaterial(radius: number) {
  const map = surfaceMap("/planets/saturn_ring.png");
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uSun: { value: SUN_DIR },
      uRadius: { value: radius },
      uReveal: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vWorld;
      varying vec3 vCenter;
      void main() {
        vPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSun;
      uniform float uRadius;
      uniform float uReveal;
      varying vec3 vPos;
      varying vec3 vWorld;
      varying vec3 vCenter;
      void main() {
        float r = length(vPos.xy) / uRadius;
        float t = (r - ${RING_INNER.toFixed(2)}) / ${(RING_OUTER - RING_INNER).toFixed(2)};
        vec4 m = texture2D(uMap, vec2(t, 0.5));
        // Planet shadow: is the way to the sun blocked by the sphere?
        vec3 toC = vCenter - vWorld;
        float along = dot(toC, uSun);
        float miss = length(toC - uSun * along);
        float shadow = along > 0.0 ? smoothstep(uRadius * 0.96, uRadius * 1.04, miss) : 1.0;
        float light = 0.12 + 0.88 * shadow;
        float a = m.a * 0.9 * uReveal;
        gl_FragColor = vec4(vec3(m.r * 1.1 * light), a);
        #include <colorspace_fragment>
      }
    `,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
}
