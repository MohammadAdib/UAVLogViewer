import {
    smoothGlb,
    stlToGlb,
    stlVertices,
} from "@/features/scene/lib/stlToGlb.js";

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
        normals: new Float32Array(
            buffer.slice(binAt + count * 12, binAt + count * 24),
        ),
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

    // two triangles that share the edge along X, the second folded up by the angle
    const fold = (degrees) => {
        const a = (degrees * Math.PI) / 180;
        return [
            [
                [0, 0, 0],
                [0, -10, 0],
                [10, 0, 0],
            ],
            [
                [0, 0, 0],
                [10, 0, 0],
                [0, 10 * Math.cos(a), 10 * Math.sin(a)],
            ],
        ];
    };
    const cornerNormal = (normals, corner) =>
        [...normals.slice(corner * 3, corner * 3 + 3)].map(
            (v) => Math.round(v * 1000) / 1000 + 0,
        );

    test("shades a curve smoothly and keeps an edge sharp", () => {
        const curve = readGlb(stlToGlb(binaryStl(fold(20)))).normals;
        // the shared corners: 1st and 3rd of the first triangle, 1st and 2nd of the second
        expect(cornerNormal(curve, 0)).toEqual(cornerNormal(curve, 3));
        expect(cornerNormal(curve, 2)).toEqual(cornerNormal(curve, 4));
        expect(cornerNormal(curve, 0)).not.toEqual(cornerNormal(curve, 1));

        const edge = readGlb(stlToGlb(binaryStl(fold(90)))).normals;
        expect(cornerNormal(edge, 0)).toEqual(cornerNormal(edge, 1));
        expect(cornerNormal(edge, 0)).not.toEqual(cornerNormal(edge, 3));
    });

    test("smooths a model saved with one normal per triangle", () => {
        const glb = stlToGlb(binaryStl(fold(20)));
        const flat = glb.slice(0);
        new Uint8Array(flat).fill(0, flat.byteLength - 6 * 12);
        expect(new Uint8Array(smoothGlb(flat))).toEqual(new Uint8Array(glb));
    });

    test("refuses a file without triangles", () => {
        expect(() =>
            stlToGlb(new TextEncoder().encode("hello").buffer),
        ).toThrow(/no triangles/);
    });
});
