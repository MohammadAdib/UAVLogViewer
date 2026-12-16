import { GeographicProjection, ScreenSpaceCameraController } from "cesium";
import { zoomInertia } from "@/features/scene/lib/mouseControls.js";

// how far Cesium glides on after a movement of 1: half of it every frame, fading out
function glide(frameTime) {
    const rate = (1 - zoomInertia(frameTime)) * 25;
    let sum = 0;
    for (let t = frameTime; t < 3; t += frameTime) {
        sum += 0.5 * Math.exp(-rate * t);
    }
    return sum;
}

describe("mouse controls of the 3D view", () => {
    test("a zoom glides as far at any frame rate", () => {
        expect(glide(1 / 100)).toBeCloseTo(glide(1 / 60), 1);
        expect(glide(1 / 144)).toBeCloseTo(glide(1 / 60), 1);
    });

    test("the inertia stays in Cesium's range", () => {
        for (const frameTime of [0, 1 / 1000, 1 / 60, 0.1]) {
            expect(zoomInertia(frameTime)).toBeGreaterThanOrEqual(0);
            expect(zoomInertia(frameTime)).toBeLessThan(1);
        }
    });

    // MouseControls sets these two, which are private: a Cesium update may rename them
    test("Cesium still has the zoom limits", () => {
        const controller = new ScreenSpaceCameraController({
            canvas: document.createElement("canvas"),
            mapProjection: new GeographicProjection(),
        });
        expect(controller._minimumZoomRate).toBeTypeOf("number");
        expect(controller._maximumZoomRate).toBeTypeOf("number");
        controller.destroy();
    });
});
