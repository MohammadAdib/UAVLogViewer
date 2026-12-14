import { stlToGlb, stlVertices } from "@/features/scene/lib/stlToGlb.js";

// one triangle, a dart pointing to -X (the nose of an STL vehicle model), 10 units wide along Y
const TRIANGLE = [
    [-10, 0, 0],
    [10, 5, 0],
    [10, -5, 2],
];

function binaryStl(triangles) {
    const buffer = new ArrayBuffer(84 + triangles.length * 50);
    const view = new DataView(buffer);
    view.setUint32(80, triangles.length, true);
    triangles.forEach((triangle, t) => {
        triangle.flat().forEach((value, k) => {
            view.setFloat32(84 + t * 50 + 12 + k * 4, value, true);
        });
    });
    return buffer;
}

function asciiStl(triangles) {
    const facets = triangles.map(
        (triangle) =>
            "facet normal 0 0 1\n outer loop\n" +
            triangle.map((v) => `  vertex ${v.join(" ")}\n`).join("") +
            " endloop\nendfacet\n",
    );
    return new TextEncoder().encode(`solid test\n${facets.join("")}endsolid\n`)
        .buffer;
}

function readGlb(buffer) {
    const view = new DataView(buffer);
    const jsonLength = view.getUint32(12, true);
    const json = JSON.parse(
        new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)),
    );
    const binAt = 20 + jsonLength + 8;
    const count = json.accessors[0].count;
    return {
        magic: view.getUint32(0, true),
        length: view.getUint32(8, true),
        json,
        positions: new Float32Array(buffer.slice(binAt, binAt + count * 12)),
    };
}

describe("stlToGlb", () => {
    test("reads binary and ASCII STL alike", () => {
        expect([...stlVertices(binaryStl([TRIANGLE]))]).toEqual(
            TRIANGLE.flat(),
        );
        expect([...stlVertices(asciiStl([TRIANGLE]))]).toEqual(TRIANGLE.flat());
    });

    test("writes a glb with positions and normals", () => {
        const glb = stlToGlb(binaryStl([TRIANGLE]));
        const { magic, length, json } = readGlb(glb);
        expect(magic).toBe(0x46546c67);
        expect(length).toBe(glb.byteLength);
        expect(json.meshes[0].primitives[0].attributes).toEqual({
            POSITION: 0,
            NORMAL: 1,
        });
        expect(json.accessors[0].count).toBe(3);
    });

    test("turns the nose to +Z, Z up to Y up, and scales the span to 10", () => {
        const { json, positions } = readGlb(stlToGlb(asciiStl([TRIANGLE])));
        // the nose (-10, 0, 0) is forward, at +Z; its 20-unit length keeps the 10-unit span's scale
        // (+ 0 turns -0 into 0)
        expect([...positions.slice(0, 3)].map((v) => v + 0)).toEqual([
            0, -1, 10,
        ]);
        expect(json.accessors[0].min).toEqual([-5, -1, -10]);
        expect(json.accessors[0].max).toEqual([5, 1, 10]);
    });

    test("refuses a file without triangles", () => {
        expect(() =>
            stlToGlb(new TextEncoder().encode("hello").buffer),
        ).toThrow(/no triangles/);
    });
});
