import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import {
  LAST_S,
  OVERVIEW_FROM,
  POS_CURVE,
  S_LIFTOFF,
  S_SHATTER,
  UP,
  activeChapter,
  bridgeVisible,
  darkness,
  inHall,
  impact,
  introVisible,
  sFromProgress,
  smooth,
  tunnelDark,
  stopProgress,
  tourCaption,
  viewAt,
  worldTitle,
} from "@/lib/path";
import { useStory } from "@/lib/store";
import { chime, setMood, whoosh } from "@/lib/sound";

const BASE_FOV = 50;
const pos = new Vector3();
const dir = new Vector3();
const look = new Vector3();
/** Where the camera wants to look; the real camera eases its rotation towards it. */
const aim = new PerspectiveCamera();

/**
 * Flies the camera along the story path. Scroll sets the target position;
 * the rig damps towards it and layers on the scripted dutch angles, a
 * little idle sway and a speed-dependent FOV kick.
 *
 * In the rotunda the camera is held level, like an architectural photo:
 * where the path looks up or down, the frame is shifted instead (a shift
 * lens, see setViewOffset), so the columns stay upright.
 */
export function CameraRig() {
  const camera = useThree((st) => st.camera) as PerspectiveCamera;
  const scene = useThree((st) => st.scene);
  const s = useRef(sFromProgress(useStory.getState().progress));
  const started = useRef(false);
  const audio = useRef({ mood: -1 });
  const dolly = useRef(0);

  useEffect(() => {
    if (process.env.NODE_ENV === "development") Object.assign(window, { __cam: camera, __scene: scene });
  }, [camera, scene]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const target = sFromProgress(useStory.getState().progress);
    const prev = s.current;
    s.current = MathUtils.damp(s.current, target, 2.4, dt);
    const sv = s.current;
    const speed = Math.abs(sv - prev) / Math.max(dt, 1e-4);

    POS_CURVE.getPoint(sv / LAST_S, pos);
    const roll = viewAt(sv, dir);

    // On a stop the frame holds and only eases in a little as you scroll on.
    const hold = stopProgress(useStory.getState().progress);
    dolly.current = MathUtils.damp(dolly.current, hold < 0 ? 0 : hold * 0.22, 2.4, dt);
    pos.addScaledVector(dir, dolly.current);

    // The entrance: once the preloader lets go, the camera glides in to the
    // temple from further back and a little higher.
    const { enteredAt } = useStory.getState();
    const enter = enteredAt ? Math.min(1, (performance.now() - enteredAt) / 4200) : 0;
    const away = Math.pow(1 - enter, 3);
    if (away > 0) {
      pos.addScaledVector(dir, -9 * away);
      pos.y += 2.2 * away;
    }

    // Idle sway, larger out in space than inside the temple.
    const t = state.clock.elapsedTime;
    const amp = MathUtils.lerp(0.05, 0.3, darkness(sv));
    pos.x += Math.sin(t * 0.31) * amp;
    pos.y += Math.sin(t * 0.23 + 1.3) * amp * 0.7;
    pos.z += Math.sin(t * 0.27 + 2.1) * amp;

    // A short shake as the bust breaks.
    const jolt = impact(sv);
    if (jolt > 0) {
      pos.x += (Math.sin(t * 61) + Math.sin(t * 37)) * 0.035 * jolt;
      pos.y += (Math.sin(t * 53) + Math.sin(t * 29)) * 0.03 * jolt;
    }

    // Dev only: window.__look = { pos: [x, y, z], at: [x, y, z] } holds a fixed view.
    const look0 = process.env.NODE_ENV === "development" && (window as { __look?: { pos: number[]; at: number[] } }).__look;
    if (look0) {
      pos.fromArray(look0.pos);
      dir.fromArray(look0.at).sub(pos).normalize();
    }

    // Level in the hall (until Plato takes off): drop the pitch, and shift
    // the frame by as much (below), so what the path aimed at stays put.
    const level = 1 - smooth(S_SHATTER + 0.15, S_LIFTOFF - 0.4, sv);
    const pitch = Math.asin(MathUtils.clamp(dir.y, -1, 1));
    const flat = Math.hypot(dir.x, dir.z);
    if (level > 0 && flat > 1e-4) {
      const keep = pitch * (1 - level);
      dir.set((dir.x / flat) * Math.cos(keep), Math.sin(keep), (dir.z / flat) * Math.cos(keep));
    }

    camera.position.copy(pos);
    aim.position.copy(pos);
    aim.up.copy(UP);
    look.copy(pos).addScaledVector(dir, 50);
    aim.lookAt(look);
    aim.rotateZ(roll + Math.sin(t * 0.37) * 0.006 * (1 - level));
    // Rotation lags a little behind the path: turns ease in and out instead of snapping.
    if (!started.current) {
      camera.quaternion.copy(aim.quaternion);
      started.current = true;
    } else camera.quaternion.slerp(aim.quaternion, 1 - Math.exp(-3.5 * dt));

    // A little wider at speed.
    const fov = BASE_FOV + MathUtils.clamp(speed * 3, 0, 6);
    camera.fov = MathUtils.damp(camera.fov, fov, 2.5, dt);
    // The shift lens: move the frame up (or down) by the pitch we took out.
    const { width, height } = state.size;
    const shift = (Math.tan(pitch) / Math.tan(MathUtils.degToRad(camera.fov / 2))) * level;
    if (Math.abs(shift) > 1e-4) camera.setViewOffset(width, height, 0, (-shift * height) / 2, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();

    // Publish derived state; only touch the store when something changes.
    const st = useStory.getState();
    const next = {
      active: activeChapter(sv),
      intro: introVisible(sv),
      bridge: bridgeVisible(sv),
      // Light text in the night rotunda, the dark tunnel and over the city from dusk on.
      dark: inHall(sv) > 0.5 || darkness(sv) > 0.12 || tunnelDark(sv) > 0.5,
      overview: sv > OVERVIEW_FROM,
      worldTitle: worldTitle(sv),
      caption: tourCaption(sv),
    };
    const changed = (Object.keys(next) as (keyof typeof next)[]).some((k) => next[k] !== st[k]);
    if (st.sound) {
      // A bell for each new chapter, a swell of air as each place comes into
      // view, and the ambient darkens as night falls.
      if (next.active !== st.active && next.active >= 0) chime(next.active);
      if (next.worldTitle !== st.worldTitle && next.worldTitle >= 0) whoosh();
      const mood = Math.round(darkness(sv) * 20) / 20;
      if (mood !== audio.current.mood) setMood(mood);
      audio.current.mood = mood;
    }
    if (changed) useStory.setState({ ...next, s: sv });
    else st.s = sv; // hot value, read imperatively — no re-render
  });

  return null;
}
