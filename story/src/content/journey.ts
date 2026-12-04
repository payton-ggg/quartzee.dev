/**
 * The seven classical spheres — the "planets" of antiquity, ordered as in the
 * geocentric cosmos Plato described: Moon, Mercury, Venus, Sun, Mars, Jupiter,
 * Saturn. Each sphere is one chapter of the story; its moons are projects.
 *
 * All texts below are PLACEHOLDERS — replace them with real content.
 */

export type SolidKind =
  | "tetrahedron"
  | "cube"
  | "octahedron"
  | "dodecahedron"
  | "icosahedron";

export interface Satellite {
  name: string;
  blurb: string;
}

export interface Sphere {
  id: string;
  numeral: string;
  /** Greek deity name shown as the sphere's name */
  deity: string;
  /** What the ancients called it */
  classical: string;
  /** Life chapter */
  title: string;
  years: string;
  body: string;
  /** Planet body palette (top / bottom of the synthwave gradient) */
  colorA: string;
  colorB: string;
  radius: number;
  /** Platonic solid wrapped around the sphere */
  solid: SolidKind;
  /** Orbit around Earth (origin) */
  orbitRadius: number;
  /** Angle on the orbit, radians */
  angle: number;
  /** Orbit tilt, radians */
  inclination: number;
  /** Orbit tilt axis direction, radians */
  node: number;
  ring?: boolean;
  satellites: Satellite[];
}

export const SPHERES: Sphere[] = [
  {
    id: "selene",
    numeral: "I",
    deity: "Selene",
    classical: "The Moon",
    title: "Origins",
    years: "19XX — 20XX",
    body: "Placeholder. Where it all started: childhood, the first curiosity, the first questions.",
    colorA: "#9ff3ff",
    colorB: "#5a4bff",
    radius: 4,
    solid: "icosahedron",
    orbitRadius: 34,
    angle: 0.5,
    inclination: 0.12,
    node: 0.3,
    satellites: [],
  },
  {
    id: "hermes",
    numeral: "II",
    deity: "Hermes",
    classical: "Mercury",
    title: "School & first code",
    years: "20XX — 20XX",
    body: "Placeholder. The messenger sphere — learning to speak to machines.",
    colorA: "#2affc0",
    colorB: "#1a6bff",
    radius: 4.5,
    solid: "octahedron",
    orbitRadius: 58,
    angle: 1.35,
    inclination: -0.1,
    node: 1.2,
    satellites: [{ name: "First project", blurb: "Placeholder" }],
  },
  {
    id: "aphrodite",
    numeral: "III",
    deity: "Aphrodite",
    classical: "Venus",
    title: "Passions",
    years: "20XX — 20XX",
    body: "Placeholder. Music, art, people — the things that made life beautiful.",
    colorA: "#ff7ad9",
    colorB: "#7a1bff",
    radius: 5,
    solid: "icosahedron",
    orbitRadius: 82,
    angle: 2.2,
    inclination: 0.14,
    node: 2.4,
    satellites: [],
  },
  {
    id: "helios",
    numeral: "IV",
    deity: "Helios",
    classical: "The Sun",
    title: "University",
    years: "20XX — 20XX",
    body: "Placeholder. The central sphere — the period that lit everything up.",
    colorA: "#ffd23f",
    colorB: "#ff2f7a",
    radius: 7,
    solid: "dodecahedron",
    orbitRadius: 108,
    angle: 3.05,
    inclination: -0.08,
    node: 0.8,
    satellites: [
      { name: "Project A", blurb: "Placeholder" },
      { name: "Project B", blurb: "Placeholder" },
    ],
  },
  {
    id: "ares",
    numeral: "V",
    deity: "Ares",
    classical: "Mars",
    title: "First battles",
    years: "20XX — 20XX",
    body: "Placeholder. The first job, the first production fires, the first wins.",
    colorA: "#ff5e3a",
    colorB: "#b0127a",
    radius: 5,
    solid: "tetrahedron",
    orbitRadius: 134,
    angle: 3.9,
    inclination: 0.1,
    node: 3.1,
    satellites: [{ name: "Project C", blurb: "Placeholder" }],
  },
  {
    id: "zeus",
    numeral: "VI",
    deity: "Zeus",
    classical: "Jupiter",
    title: "Zernote",
    years: "2025 — now",
    body: "Placeholder. Frontend / full-stack engineering — building the platform.",
    colorA: "#b18cff",
    colorB: "#1fd2ff",
    radius: 8,
    solid: "cube",
    orbitRadius: 160,
    angle: 4.75,
    inclination: -0.12,
    node: 1.9,
    satellites: [
      { name: "Web platform", blurb: "Placeholder" },
      { name: "Cloud infra", blurb: "Placeholder" },
      { name: "Project D", blurb: "Placeholder" },
    ],
  },
  {
    id: "kronos",
    numeral: "VII",
    deity: "Kronos",
    classical: "Saturn",
    title: "What comes next",
    years: "∞",
    body: "Placeholder. The outermost sphere — time, ambitions and the road ahead.",
    colorA: "#ffe08a",
    colorB: "#ff3d9a",
    radius: 6.5,
    solid: "dodecahedron",
    orbitRadius: 186,
    angle: 5.6,
    inclination: 0.09,
    node: 0.2,
    ring: true,
    satellites: [{ name: "Future idea", blurb: "Placeholder" }],
  },
];

export const MAIN_SITE_URL = "https://platon.best";
