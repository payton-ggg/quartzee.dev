import {
  AmbientLight,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LatheGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// An ice crystal behind the page. It turns and drifts slower than the text
// while scrolling, and leans a little towards the mouse.
export function startCrystal(canvas: HTMLCanvasElement) {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.z = 11;

  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;

  const green = new DirectionalLight(new Color("#4ade80"), 4);
  green.position.set(-5, 2, 3);
  const blue = new DirectionalLight(new Color("#7cc4ff"), 3);
  blue.position.set(5, -1, 2);
  scene.add(green, blue, new AmbientLight("#ffffff", 0.15));

  // Six-sided prism with pointed ends
  const geometry = new LatheGeometry(
    [new Vector2(0.001, -2.3), new Vector2(0.75, -1.35), new Vector2(0.95, 1.1), new Vector2(0.001, 2.5)],
    6,
  );
  const ice = new MeshPhysicalMaterial({
    color: "#8ecbff",
    metalness: 0.25,
    roughness: 0.08,
    clearcoat: 1,
    envMapIntensity: 0.6,
    flatShading: true,
    transparent: true,
    opacity: 0.55,
  });
  const edgeGeometry = new EdgesGeometry(geometry);
  const edge = new LineBasicMaterial({ color: "#d6ecff", transparent: true, opacity: 0.35 });

  const cluster = new Group();
  // x, y, z, scale, tilt
  const shards = [
    [0, 0, 0, 1.15, 0.18],
    [-1.25, -1.1, 0.3, 0.55, 0.75],
    [1.3, -0.9, -0.2, 0.62, -0.65],
    [0.9, 1.35, -0.9, 0.34, -0.3],
    [-1.6, 1.0, -0.6, 0.24, 0.5],
    [0.3, -2.1, 0.8, 0.28, -1.2],
  ];
  for (const [x, y, z, scale, tilt] of shards) {
    const shard = new Mesh(geometry, ice);
    shard.add(new LineSegments(edgeGeometry, edge));
    shard.position.set(x, y, z);
    shard.scale.setScalar(scale);
    shard.rotation.z = tilt;
    cluster.add(shard);
  }
  scene.add(cluster);

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse = { x: 0, y: 0 };
  const current = { progress: 0, x: 0, y: 0 };
  let baseX = 0;
  let frame = 0;

  const draw = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const target = calm || max <= 0 ? 0 : window.scrollY / max;
    current.progress += (target - current.progress) * 0.08;
    current.x += (mouse.x - current.x) * 0.05;
    current.y += (mouse.y - current.y) * 0.05;

    const p = current.progress;
    cluster.rotation.set(0.15 + current.y * 0.18, p * Math.PI * 2.4 + current.x * 0.3, p * 0.5 - 0.2);
    cluster.position.set(baseX, -0.8 + p * 1.8, 0);
    renderer.render(scene, camera);

    // Render only while something is still moving
    const moving =
      Math.abs(target - p) > 0.0005 ||
      Math.abs(mouse.x - current.x) > 0.002 ||
      Math.abs(mouse.y - current.y) > 0.002;
    frame = moving ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const narrow = width < 768;
    baseX = narrow ? 0.6 : 2.4;
    cluster.scale.setScalar(narrow ? 0.62 : 1);
    wake();
  };
  const onMouse = (e: MouseEvent) => {
    if (calm) return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    wake();
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("mousemove", onMouse);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    window.removeEventListener("scroll", wake);
    window.removeEventListener("mousemove", onMouse);
    geometry.dispose();
    edgeGeometry.dispose();
    ice.dispose();
    edge.dispose();
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
