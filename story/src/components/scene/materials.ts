import { Color, ShaderMaterial, AdditiveBlending, BackSide, DoubleSide } from "three";

/** Synthwave planet: vertical gradient, retro-sun stripes and a fresnel rim. */
export function planetMaterial(a: string, b: string) {
  return new ShaderMaterial({
    uniforms: {
      uA: { value: new Color(a) },
      uB: { value: new Color(b) },
      uTime: { value: 0 },
      uHover: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uA;
      uniform vec3 uB;
      uniform float uTime;
      uniform float uHover;
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vLocal;
      void main() {
        float h = normalize(vLocal).y * 0.5 + 0.5;
        vec3 col = mix(uB, uA, smoothstep(0.1, 0.95, h));
        // Retro-sun stripes, thicker towards the bottom, slowly scrolling.
        float band = fract(h * 14.0 + uTime * 0.08);
        float thick = smoothstep(0.62, 0.05, h) * 0.55;
        float stripe = step(band, thick);
        col = mix(col, vec3(0.035, 0.0, 0.09), stripe * 0.92);
        float rim = pow(1.0 - max(dot(vN, vView), 0.0), 2.4);
        col *= 0.82;
        col += uA * rim * (0.9 + uHover * 1.5);
        col *= 1.0 + uHover * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Back-side additive halo around a sphere. */
export function haloMaterial(color: string, power = 3) {
  return new ShaderMaterial({
    uniforms: { uC: { value: new Color(color) }, uP: { value: power } },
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
      uniform vec3 uC;
      uniform float uP;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        float i = pow(max(dot(vN, -vView), 0.0), uP);
        gl_FragColor = vec4(uC * i * 1.4, i);
      }
    `,
    side: BackSide,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
}

/** Striped planetary ring. */
export function ringMaterial(a: string, b: string) {
  return new ShaderMaterial({
    uniforms: { uA: { value: new Color(a) }, uB: { value: new Color(b) } },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uA;
      uniform vec3 uB;
      varying vec3 vPos;
      void main() {
        float r = length(vPos.xy);
        float bands = 0.55 + 0.45 * sin(r * 9.0) * sin(r * 2.3 + 1.0);
        vec3 col = mix(uB, uA, fract(r * 0.35));
        gl_FragColor = vec4(col * 1.2, bands * 0.55);
      }
    `,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
}
