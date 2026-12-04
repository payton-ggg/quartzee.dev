"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { MathUtils, PerspectiveCamera, Vector2, Vector3 } from "three";
import {
  INTRO_UNTIL,
  LAST_S,
  LOOK_CURVE,
  OVERVIEW_FROM,
  POS_CURVE,
  UP,
  activeSphere,
  lookFocus,
  sFromProgress,
} from "@/lib/path";
import { useStory } from "@/lib/store";
import { whoosh } from "@/lib/sound";

const BASE_FOV = 52;
const pos = new Vector3();
const look = new Vector3();
const ahead = new Vector3();
const tA = new Vector3();
const tB = new Vector3();
const right = new Vector3();
const camUp = new Vector3();

/**
 * Flies the camera along the story path. Scroll sets the target position on
 * the path; the rig damps towards it and layers on banking, idle sway, mouse
 * parallax and a speed-dependent FOV kick so the camera never feels static.
 */
export function CameraRig() {
  const camera = useThree((st) => st.camera) as PerspectiveCamera;
  const s = useRef(sFromProgress(useStory.getState().progress));
  const roll = useRef(0);
  const mouse = useRef(new Vector2());
  const mouseTarget = useRef(new Vector2());

  useEffect(() => {
    if (process.env.NODE_ENV === "development") Object.assign(window, { __cam: camera });
  }, [camera]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      mouseTarget.current.set(
        (e.clientX / innerWidth) * 2 - 1,
        -((e.clientY / innerHeight) * 2 - 1),
      );
    };
    addEventListener("pointermove", onMove);
    return () => removeEventListener("pointermove", onMove);
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const target = sFromProgress(useStory.getState().progress);
    const prev = s.current;
    s.current = MathUtils.damp(s.current, target, 3.2, dt);
    const sv = s.current;
    const speed = Math.abs(sv - prev) / Math.max(dt, 1e-4);

    const u = sv / LAST_S;
    POS_CURVE.getPoint(u, pos);
    LOOK_CURVE.getPoint(u, look);
    // Mid-flight, look where we are going; at stations, at the subject.
    const focus = lookFocus(sv);
    if (focus < 1) {
      // Blend view directions (not points) so a target passing close to the
      // camera can never whip the view around.
      POS_CURVE.getPoint(Math.min(u + 0.6 / LAST_S, 1), ahead).sub(pos);
      ahead.y *= 0.4;
      ahead.normalize();
      look.sub(pos).normalize();
      look.lerpVectors(ahead, look, focus * focus * (3 - 2 * focus)).normalize();
      look.multiplyScalar(60).add(pos);
    }

    // Idle sway — always a little alive, calmer in the overview.
    const t = state.clock.elapsedTime;
    const swayAmp = MathUtils.lerp(0.45, 3, MathUtils.smoothstep(sv, LAST_S - 1, LAST_S));
    pos.x += Math.sin(t * 0.31) * swayAmp;
    pos.y += Math.sin(t * 0.23 + 1.3) * swayAmp * 0.7;
    pos.z += Math.sin(t * 0.27 + 2.1) * swayAmp;

    // Mouse parallax in camera space.
    mouse.current.lerp(mouseTarget.current, 1 - Math.exp(-3 * dt));
    right.subVectors(look, pos).normalize().cross(UP).normalize();
    camUp.crossVectors(right, look.clone().sub(pos).normalize());
    pos.addScaledVector(right, mouse.current.x * 1.4);
    pos.addScaledVector(camUp, mouse.current.y * 0.9);

    camera.position.copy(pos);
    camera.up.copy(UP);
    camera.lookAt(look);

    // Bank into turns: compare path heading slightly ahead vs. behind.
    const du = 0.004;
    POS_CURVE.getTangent(MathUtils.clamp(u - du, 0, 1), tA);
    POS_CURVE.getTangent(MathUtils.clamp(u + du, 0, 1), tB);
    let yaw = Math.atan2(tB.x, tB.z) - Math.atan2(tA.x, tA.z);
    if (yaw > Math.PI) yaw -= Math.PI * 2;
    if (yaw < -Math.PI) yaw += Math.PI * 2;
    const bank = MathUtils.clamp(yaw * 4 * Math.min(speed, 1.5), -0.32, 0.32);
    roll.current = MathUtils.damp(roll.current, bank, 2.5, dt);
    camera.rotateZ(roll.current + Math.sin(t * 0.37) * 0.012 + mouse.current.x * -0.02);

    // Warp-ish FOV kick when travelling fast.
    const fov = BASE_FOV + MathUtils.clamp(speed * 7, 0, 14);
    camera.fov = MathUtils.damp(camera.fov, fov, 4, dt);
    camera.updateProjectionMatrix();

    // Publish derived state; only touch the store when something changes.
    const st = useStory.getState();
    const active = activeSphere(sv);
    const overview = sv > OVERVIEW_FROM;
    const intro = sv < INTRO_UNTIL;
    if (active !== st.active && active >= 0 && st.sound) whoosh();
    if (active !== st.active || overview !== st.overview || intro !== st.intro) {
      useStory.setState({ active, overview, intro, s: sv });
    } else {
      st.s = sv; // hot value, read imperatively — no re-render
    }
  });

  return null;
}
