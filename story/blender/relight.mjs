// The per-vertex light of a scan has dark specks where Blender found a vertex
// in a crevice or inside the mesh. Keep only the broad light: each vertex
// first takes the brightest of its neighbours (the specks close up), then it
// is smoothed out. The site adds the fine shape back with live shading.
// Run: node relight.mjs in.glb out.glb [grow] [smooth]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [src, dst, grow = '2', rounds = '14'] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
for (const mesh of doc.getRoot().listMeshes())
  for (const p of mesh.listPrimitives()) {
    const ca = p.getAttribute('COLOR_0');
    const raw = ca.getArray();
    const scale = ca.getNormalized() ? (raw instanceof Uint16Array ? 65535 : raw instanceof Uint8Array ? 255 : 1) : 1;
    const n = ca.getCount(), w = ca.getElementSize();
    let c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = raw[i * w + k] / scale;
    // neighbours from the triangles
    const idx = p.getIndices().getArray();
    const deg = new Uint32Array(n);
    for (let t = 0; t < idx.length; t++) deg[idx[t]] += 2;
    const start = new Uint32Array(n + 1);
    for (let i = 0; i < n; i++) start[i + 1] = start[i] + deg[i];
    const nb = new Uint32Array(start[n]), fill = start.slice(0, n);
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, d] = [idx[t], idx[t + 1], idx[t + 2]];
      nb[fill[a]++] = b; nb[fill[a]++] = d;
      nb[fill[b]++] = a; nb[fill[b]++] = d;
      nb[fill[d]++] = a; nb[fill[d]++] = b;
    }
    const lum = (arr, i) => arr[i * 3] * 0.3 + arr[i * 3 + 1] * 0.59 + arr[i * 3 + 2] * 0.11;
    for (let r = 0; r < +grow; r++) {
      const out = c.slice();
      for (let i = 0; i < n; i++) {
        let best = i;
        for (let j = start[i]; j < start[i + 1]; j++) if (lum(c, nb[j]) > lum(c, best)) best = nb[j];
        for (let k = 0; k < 3; k++) out[i * 3 + k] = c[best * 3 + k];
      }
      c = out;
    }
    for (let r = 0; r < +rounds; r++) {
      const out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const m = start[i + 1] - start[i];
        for (let k = 0; k < 3; k++) {
          let s = 0;
          for (let j = start[i]; j < start[i + 1]; j++) s += c[nb[j] * 3 + k];
          out[i * 3 + k] = m ? 0.5 * c[i * 3 + k] + 0.5 * (s / m) : c[i * 3 + k];
        }
      }
      c = out;
    }
    const rgba = new Float32Array(n * 4);
    // the alpha (the stone's id on the walls) is kept as it was
    for (let i = 0; i < n; i++) rgba.set([c[i * 3], c[i * 3 + 1], c[i * 3 + 2], w === 4 ? raw[i * 4 + 3] / scale : 1], i * 4);
    p.setAttribute('COLOR_0', doc.createAccessor().setArray(rgba).setType('VEC4').setBuffer(ca.getBuffer()));
    console.log(n, 'verts relit');
  }
await io.write(dst, doc);
