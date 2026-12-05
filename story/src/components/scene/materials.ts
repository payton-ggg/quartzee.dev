import { AdditiveBlending, BackSide, Color, DoubleSide, ShaderMaterial } from "three";
import type { World } from "@/content/journey";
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

/* Worley-style craters: bowls with raised rims around random cell points. */
const CRATERS = /* glsl */ `
vec3 hash3(vec3 p){
  p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));
  return fract(sin(p)*43758.5453123);
}
float craters(vec3 p){
  vec3 i=floor(p); vec3 f=fract(p);
  float h=0.0;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 o=vec3(float(x),float(y),float(z));
    vec3 r=hash3(i+o);
    float size=0.18+0.32*r.x;
    float d=length(o+r-f)/size;
    if(d<1.6){
      float bowl=smoothstep(1.0,0.0,d); bowl*=bowl;
      float rim=exp(-pow((d-1.0)*4.0,2.0));
      h+=(rim*0.35-bowl*0.9)*step(0.35,r.y);
    }
  }
  return h;
}
`;

/** Realistic monochrome planet: relief, craters or bands, hard terminator, thin atmosphere. */
export function planetMaterial(world: World) {
  const { seed, craters, bands, albedo } = world.surface;
  return new ShaderMaterial({
    uniforms: {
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
      varying vec3 vLocal;
      varying vec3 vN;
      varying vec3 vWorld;
      void main() {
        vLocal = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      uniform float uSeed;
      uniform float uCraters;
      uniform float uBands;
      uniform float uAlbedo;
      uniform float uHover;
      uniform float uReveal;
      varying vec3 vLocal;
      varying vec3 vN;
      varying vec3 vWorld;
      ${SIMPLEX}
      ${CRATERS}
      float fbm(vec3 p){
        float s=0.0, a=0.5;
        for(int i=0;i<5;i++){ s+=a*snoise(p); p*=2.03; a*=0.5; }
        return s;
      }
      void main() {
        vec3 p = vLocal * 2.2 + uSeed;
        // Height field: rolling terrain + craters, flattened for gas giants.
        float terrain = fbm(p);
        float h = terrain * (1.0 - uBands * 0.85);
        h += uCraters * (craters(p * 2.0) * 0.6 + craters(p * 5.0 + 3.0) * 0.25);

        // Albedo: maria-like dark patches, or latitude bands for giants.
        float maria = smoothstep(0.05, 0.4, fbm(p * 0.6 + 7.0));
        float lat = vLocal.y;
        float band = sin(lat * 22.0 + fbm(p * vec3(0.6, 3.0, 0.6)) * 3.0) * 0.5 + 0.5;
        float tone = mix(1.0 - maria * 0.35, 0.6 + band * 0.45, uBands);
        tone *= uAlbedo * (0.9 + terrain * 0.15);

        // Bump mapping from screen-space derivatives of the height.
        vec3 N = normalize(vN);
        vec3 dpdx = dFdx(vWorld), dpdy = dFdy(vWorld);
        float dhx = dFdx(h), dhy = dFdy(h);
        vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
        float det = dot(dpdx, r1);
        float bump = 0.35 * (1.0 - uBands * 0.8);
        vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
        vec3 Nb = normalize(abs(det) * N - bump * grad);

        // Hard terminator like a moon photograph, with a faint fill.
        float diff = max(dot(Nb, uSun), 0.0);
        float lit = pow(diff, 0.85);
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float day = smoothstep(-0.15, 0.25, dot(N, uSun));
        float c = tone * lit + 0.012 + rim * day * 0.35;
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

/** Fine grey ring bands, lit by the sun. */
export function ringMaterial() {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color("#d8d4cb") }, uReveal: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uReveal;
      varying vec3 vPos;
      float h(float x){ return fract(sin(x * 91.3) * 43758.5); }
      void main() {
        float r = length(vPos.xy);
        float k = floor(r * 6.0);
        float fine = 0.5 + 0.5 * sin(r * 40.0) * sin(r * 13.0);
        float a = mix(h(k), 1.0, 0.25) * (0.35 + 0.65 * fine);
        gl_FragColor = vec4(uColor * (0.5 + 0.5 * fine), a * 0.55 * uReveal);
      }
    `,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
}
