// The flat-shaded export gives every triangle its own vertices: share them
// again (same position and same light/stone), with smooth normals.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [src, dst] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
for (const mesh of doc.getRoot().listMeshes())
  for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION').getArray();
    const ca = p.getAttribute('COLOR_0');
    const raw = ca.getArray();
    // stored as normalized integers: back to 0..1
    const scale = ca.getNormalized() ? (raw instanceof Uint16Array ? 65535 : raw instanceof Uint8Array ? 255 : 1) : 1;
    const col = Float32Array.from(raw, (v) => v / scale);
    const idx = p.getIndices()?.getArray() ?? Uint32Array.from(pos.length / 3, (_, i) => i);
    const key = new Map(), remap = new Uint32Array(pos.length / 3), P = [], C = [];
    for (let i = 0; i < pos.length / 3; i++) {
      const k = `${pos[i*3].toFixed(4)},${pos[i*3+1].toFixed(4)},${pos[i*3+2].toFixed(4)},${col[i*4+3].toFixed(3)}`;
      let j = key.get(k);
      if (j === undefined) { j = P.length / 3; key.set(k, j); P.push(pos[i*3], pos[i*3+1], pos[i*3+2]); C.push(col[i*4], col[i*4+1], col[i*4+2], col[i*4+3]); }
      remap[i] = j;
    }
    const I = Uint32Array.from(idx, (i) => remap[i]);
    const N = new Float32Array(P.length);
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t+1], I[t+2]];
      const e1 = [P[b*3]-P[a*3], P[b*3+1]-P[a*3+1], P[b*3+2]-P[a*3+2]];
      const e2 = [P[c*3]-P[a*3], P[c*3+1]-P[a*3+1], P[c*3+2]-P[a*3+2]];
      const n = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]];
      for (const v of [a, b, c]) for (let k = 0; k < 3; k++) N[v*3+k] += n[k];
    }
    for (let v = 0; v < N.length; v += 3) { const l = Math.hypot(N[v], N[v+1], N[v+2]) || 1; N[v] /= l; N[v+1] /= l; N[v+2] /= l; }
    const buf = p.getAttribute('POSITION').getBuffer();
    const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buf);
    p.setAttribute('POSITION', acc(new Float32Array(P), 'VEC3'));
    p.setAttribute('COLOR_0', acc(new Float32Array(C), 'VEC4'));
    p.setAttribute('NORMAL', acc(N, 'VEC3'));
    p.setIndices(acc(I, 'SCALAR'));
    console.log(pos.length / 3, '->', P.length / 3, 'verts');
  }
await io.write(dst, doc);
