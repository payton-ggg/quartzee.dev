// Blender cannot read meshopt glTF: unpack the site's scans into models/.
// Run: node decode.mjs plato socrates aristotle thalia discobolus caryatid column
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const m of process.argv.slice(2)) {
  const doc = await io.read(new URL(`../public/models/${m}.glb`, import.meta.url).pathname);
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName.includes('meshopt')) ext.dispose();
  await io.write(new URL(`models/${m}.glb`, import.meta.url).pathname, doc);
  console.log(m, 'ok');
}
