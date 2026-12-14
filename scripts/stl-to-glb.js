// Converts an STL vehicle model to the glb the 3D view draws, as an upload in its settings is:
//   node scripts/stl-to-glb.js plane.stl src/assets/models/plane.glb
// The bundled plane.glb is TitanPlanner's Resources/plane.stl converted this way. Axes and size:
// see src/features/scene/lib/stlToGlb.js.
import { readFileSync, writeFileSync } from "node:fs";
import { stlToGlb } from "../src/features/scene/lib/stlToGlb.js";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
    console.error("usage: node scripts/stl-to-glb.js <model.stl> <model.glb>");
    process.exit(1);
}
const glb = stlToGlb(readFileSync(input));
writeFileSync(output, new Uint8Array(glb));
console.log(`${output}: ${glb.byteLength} bytes`);
