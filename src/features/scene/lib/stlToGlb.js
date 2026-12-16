// An STL vehicle model (binary or ASCII) as the glb (binary glTF 2.0) Cesium draws: the uploaded
// model in the 3D settings, and scripts/stl-to-glb.js for the bundled default (plane.glb).
//
// Axes: STL models for ground stations (Mission Planner's, TitanPlanner's) point the nose to -X with
// Z up; the 3D view's glTF models point it to +Z with Y up (and X to the left). Size: STL units are
// anything (usually millimetres), so the model is scaled to a span of `span` units from wingtip to
// wingtip, which is what the Wingspan setting expects (10: CesiumViewer scales by wingspan / 10).
// Centred on its bounding box, so that it sits on the track.

const GLB_MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const FLOAT = 5126;
const ARRAY_BUFFER = 34962;
// light grey, so the vehicle outline and the lighting show its shape
const COLOR = [0.84, 0.86, 0.91, 1];

// A binary STL is an 80-byte header, a triangle count and 50 bytes a triangle. ASCII files that
// happen to match that size don't start with "solid ... facet" after the header.
function isBinary(bytes) {
    if (bytes.byteLength < 84) {
        return false;
    }
    const count = new DataView(bytes.buffer, bytes.byteOffset).getUint32(
        80,
        true,
    );
    return bytes.byteLength === 84 + count * 50;
}

function binaryVertices(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const count = view.getUint32(80, true);
    const out = new Float32Array(count * 9);
    for (let t = 0; t < count; t++) {
        // after the normal (12 bytes): three vertices of three floats
        const at = 84 + t * 50 + 12;
        for (let k = 0; k < 9; k++) {
            out[t * 9 + k] = view.getFloat32(at + k * 4, true);
        }
    }
    return out;
}

function asciiVertices(bytes) {
    const text = new TextDecoder().decode(bytes);
    const values = [];
    for (const match of text.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) {
        values.push(
            Number.parseFloat(match[1]),
            Number.parseFloat(match[2]),
            Number.parseFloat(match[3]),
        );
    }
    // whole triangles only
    return Float32Array.from(
        values.slice(0, values.length - (values.length % 9)),
    );
}

// The STL's triangles as x, y, z floats, three vertices each
export function stlVertices(buffer) {
    const bytes = new Uint8Array(buffer);
    return isBinary(bytes) ? binaryVertices(bytes) : asciiVertices(bytes);
}

// STL (nose -X, Z up) to glTF (nose +Z, Y up, X left): a rotation, so the triangles keep their
// winding and face the same way
function toGltfAxes(v) {
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) {
        out[i] = -v[i + 1];
        out[i + 1] = v[i + 2];
        out[i + 2] = -v[i];
    }
    return out;
}

function bounds(v) {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < v.length; i += 3) {
        for (let k = 0; k < 3; k++) {
            min[k] = Math.min(min[k], v[i + k]);
            max[k] = Math.max(max[k], v[i + k]);
        }
    }
    return { min, max };
}

// Edges up to this angle (cosine of 40°) are part of a curved surface; sharper ones stay edges
const CREASE = 0.766;
// Steps along the longest side when vertices are compared: three of them make one exact number
const WELD_STEPS = 2 ** 17 - 1;

// each triangle's normal from its winding (STL's stored normals are often wrong), as long as twice
// its area, so that large triangles count more than the slivers along an edge
function faceNormals(v) {
    const n = new Float64Array(v.length / 3);
    for (let i = 0, t = 0; i < v.length; i += 9, t += 3) {
        const ax = v[i + 3] - v[i];
        const ay = v[i + 4] - v[i + 1];
        const az = v[i + 5] - v[i + 2];
        const bx = v[i + 6] - v[i];
        const by = v[i + 7] - v[i + 1];
        const bz = v[i + 8] - v[i + 2];
        n[t] = ay * bz - az * by;
        n[t + 1] = az * bx - ax * bz;
        n[t + 2] = ax * by - ay * bx;
    }
    return n;
}

// The corners at the same place, as rings: next[corner] is another corner there, until it comes
// back to the first. An STL repeats a vertex for each of its triangles.
function cornerRings(v) {
    const { min, max } = bounds(v);
    const size = Math.max(...max.map((value, k) => value - min[k])) || 1;
    const step = (value, k) =>
        Math.round(((value - min[k]) / size) * WELD_STEPS);
    const next = new Uint32Array(v.length / 3);
    const last = new Map();
    for (let c = 0; c < next.length; c++) {
        const key =
            (step(v[c * 3], 0) * 2 ** 17 + step(v[c * 3 + 1], 1)) * 2 ** 17 +
            step(v[c * 3 + 2], 2);
        const other = last.get(key);
        next[c] = other === undefined ? c : next[other];
        if (other !== undefined) {
            next[other] = c;
        }
        last.set(key, c);
    }
    return next;
}

function normalize(out, at, x, y, z) {
    const length = Math.hypot(x, y, z);
    // a triangle without an area has no normal: any will do
    out[at] = length > 0 ? x / length : 0;
    out[at + 1] = length > 0 ? y / length : 1;
    out[at + 2] = length > 0 ? z / length : 0;
}

// One normal per corner, the average of the triangles that meet there at less than the crease
// angle: curved surfaces are shaded smoothly, edges stay sharp. With one normal per triangle a wing
// shows its facets, and Cesium's outline, which grows the model along its normals, has gaps.
function smoothNormals(v) {
    const faces = faceNormals(v);
    const units = new Float64Array(faces.length);
    for (let t = 0; t < faces.length; t += 3) {
        normalize(units, t, faces[t], faces[t + 1], faces[t + 2]);
    }
    const next = cornerRings(v);
    const out = new Float32Array(v.length);
    for (let c = 0; c < next.length; c++) {
        const own = Math.floor(c / 3) * 3;
        let x = faces[own];
        let y = faces[own + 1];
        let z = faces[own + 2];
        for (let other = next[c]; other !== c; other = next[other]) {
            const t = Math.floor(other / 3) * 3;
            const cosine =
                units[own] * units[t] +
                units[own + 1] * units[t + 1] +
                units[own + 2] * units[t + 2];
            if (cosine > CREASE) {
                x += faces[t];
                y += faces[t + 1];
                z += faces[t + 2];
            }
        }
        normalize(out, c * 3, x, y, z);
    }
    return out;
}

const pad4 = (length) => (length + 3) & ~3;

function glb(json, bin) {
    const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
    const jsonLength = pad4(jsonBytes.length);
    const binLength = pad4(bin.byteLength);
    const total = 12 + 8 + jsonLength + 8 + binLength;
    const out = new Uint8Array(total);
    const view = new DataView(out.buffer);
    view.setUint32(0, GLB_MAGIC, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, total, true);
    view.setUint32(12, jsonLength, true);
    view.setUint32(16, CHUNK_JSON, true);
    out.set(jsonBytes, 20);
    // the JSON chunk is padded with spaces, the binary one with zeros
    out.fill(0x20, 20 + jsonBytes.length, 20 + jsonLength);
    const binAt = 20 + jsonLength;
    view.setUint32(binAt, binLength, true);
    view.setUint32(binAt + 4, CHUNK_BIN, true);
    out.set(new Uint8Array(bin), binAt + 8);
    return out.buffer;
}

// The STL file's bytes as a glb ArrayBuffer; throws when the file has no triangles
export function stlToGlb(buffer, { span = 10 } = {}) {
    const positions = toGltfAxes(stlVertices(buffer));
    if (positions.length === 0) {
        throw new Error("This file has no triangles: is it an STL model?");
    }
    const { min, max } = bounds(positions);
    const centre = min.map((value, k) => (value + max[k]) / 2);
    const width = max[0] - min[0];
    const scale = width > 0 ? span / width : 1;
    for (let i = 0; i < positions.length; i += 3) {
        for (let k = 0; k < 3; k++) {
            positions[i + k] = (positions[i + k] - centre[k]) * scale;
        }
    }
    const normals = smoothNormals(positions);
    const box = bounds(positions);
    const bin = new Uint8Array(positions.byteLength + normals.byteLength);
    bin.set(new Uint8Array(positions.buffer), 0);
    bin.set(new Uint8Array(normals.buffer), positions.byteLength);
    const count = positions.length / 3;
    const json = {
        asset: { version: "2.0", generator: "UAV Log Viewer STL import" },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ mesh: 0 }],
        meshes: [
            {
                primitives: [
                    { attributes: { POSITION: 0, NORMAL: 1 }, material: 0 },
                ],
            },
        ],
        materials: [
            {
                pbrMetallicRoughness: {
                    baseColorFactor: COLOR,
                    metallicFactor: 0.1,
                    roughnessFactor: 0.6,
                },
                // STL exports often mix up which side of a triangle is out
                doubleSided: true,
            },
        ],
        buffers: [{ byteLength: bin.byteLength }],
        bufferViews: [
            {
                buffer: 0,
                byteOffset: 0,
                byteLength: positions.byteLength,
                target: ARRAY_BUFFER,
            },
            {
                buffer: 0,
                byteOffset: positions.byteLength,
                byteLength: normals.byteLength,
                target: ARRAY_BUFFER,
            },
        ],
        accessors: [
            {
                bufferView: 0,
                componentType: FLOAT,
                count,
                type: "VEC3",
                min: box.min,
                max: box.max,
            },
            { bufferView: 1, componentType: FLOAT, count, type: "VEC3" },
        ],
    };
    return glb(json, bin.buffer);
}

// A glb written by stlToGlb before it smoothed the normals, with them smoothed
export function smoothGlb(buffer) {
    const out = buffer.slice(0);
    const view = new DataView(out);
    const jsonLength = view.getUint32(12, true);
    const json = JSON.parse(
        new TextDecoder().decode(new Uint8Array(out, 20, jsonLength)),
    );
    const binAt = 20 + jsonLength + 8;
    const [positions, normals] = json.bufferViews.map(
        ({ byteOffset, byteLength }) =>
            new Float32Array(out, binAt + byteOffset, byteLength / 4),
    );
    normals.set(smoothNormals(positions));
    return out;
}
