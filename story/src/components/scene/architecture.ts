import { BoxGeometry, BufferGeometry, CylinderGeometry, Matrix4, Shape, ExtrudeGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Building blocks of the city's architecture, all in plain marble shapes.
 * Each returns one merged geometry, ready for instancing.
 */

/**
 * A Doric column of height 1 (scale it to size): fluted shaft with a slight
 * taper, a cushion-like echinus and a square abacus; no base.
 */
export function doricColumn(flutes = 20): BufferGeometry {
  const r = 1 / 11; // about 5.5 diameters tall
  const shaftH = 0.9;
  const shaft = new CylinderGeometry(r * 0.78, r, shaftH, flutes * 3, 1, true);
  const p = shaft.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 - 0.06 * Math.pow(0.5 + 0.5 * Math.cos(a * flutes), 2);
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  shaft.translate(0, shaftH / 2, 0);
  const echinus = new CylinderGeometry(r * 1.25, r * 0.8, 0.045, 24).translate(0, shaftH + 0.0225, 0);
  const abacus = new BoxGeometry(r * 2.7, 0.055, r * 2.7).translate(0, 1 - 0.0275, 0);
  const geo = mergeGeometries([shaft, echinus, abacus].map((g) => g.toNonIndexed()))!;
  geo.computeVertexNormals();
  return geo;
}

/** A gabled roof along x: length l, width w, ridge height h, base at y = 0. */
export function gableRoof(l: number, w: number, h: number): BufferGeometry {
  const s = new Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: l, bevelEnabled: false });
  g.translate(0, 0, -l / 2);
  g.rotateY(Math.PI / 2);
  return g.toNonIndexed();
}

/** Stepped platform (crepidoma): `steps` slabs, each `rise` high, shrinking by `inset`. */
export function steps(l: number, w: number, count: number, rise: number, inset: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    parts.push(
      new BoxGeometry(l - i * 2 * inset, rise, w - i * 2 * inset).translate(0, rise * (i + 0.5), 0).toNonIndexed(),
    );
  }
  return mergeGeometries(parts)!;
}

/** Box helper: centre (x, y, z), size (l, h, w). */
export function block(x: number, y: number, z: number, l: number, h: number, w: number) {
  return new BoxGeometry(l, h, w).translate(x, y, z).toNonIndexed();
}

/** Merge several geometries into one. */
export function merge(parts: BufferGeometry[]) {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  g.computeVertexNormals();
  return g;
}

/** Column positions along a rectangle (a peristyle), corners included. */
export function peristyle(nx: number, nz: number, l: number, w: number) {
  const out: [number, number][] = [];
  for (let i = 0; i < nx; i++) {
    const x = -l / 2 + (l * i) / (nx - 1);
    out.push([x, -w / 2], [x, w / 2]);
  }
  for (let j = 1; j < nz - 1; j++) {
    const z = -w / 2 + (w * j) / (nz - 1);
    out.push([-l / 2, z], [l / 2, z]);
  }
  return out;
}

/** Instance matrices for columns of height h standing at y on (x, z) positions. */
export function columnMatrices(at: [number, number][], y: number, h: number) {
  return at.map(([x, z]) => new Matrix4().makeScale(h, h, h).setPosition(x, y, z));
}
