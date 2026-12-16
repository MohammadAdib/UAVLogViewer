import { ShadowMap } from "cesium";
import {
    DEFAULT_GRAPHICS,
    GRAPHICS_LEVELS,
    resolutionScale,
    savedGraphics,
    saveGraphics,
} from "@/features/scene/lib/graphicsQuality.js";

describe("graphics quality", () => {
    const [low, , high, ultra] = GRAPHICS_LEVELS;

    test("draws one pixel for each screen pixel, or more on Ultra", () => {
        expect(resolutionScale(high, 1)).toBe(1);
        expect(resolutionScale(high, 1.5)).toBe(1);
        expect(resolutionScale(ultra, 1)).toBe(1.5);
        expect(resolutionScale(ultra, 1.25)).toBe(1.2);
        expect(resolutionScale(ultra, 3)).toBe(1);
    });

    test("draws no more than a standard screen's pixels on Low", () => {
        expect(resolutionScale(low, 2)).toBe(0.5);
        expect(resolutionScale(low, 1)).toBe(1);
    });

    test("keeps the level across visits, and ignores a broken one", () => {
        const saved = (value) => {
            saveGraphics(value);
            return savedGraphics();
        };
        expect(saved("0")).toBe(0);
        expect(saved("3")).toBe(3);
        expect(saved("9")).toBe(DEFAULT_GRAPHICS);
        expect(saved("best")).toBe(DEFAULT_GRAPHICS);
        localStorage.clear();
        expect(savedGraphics()).toBe(DEFAULT_GRAPHICS);
    });
});

// GraphicsQuality sets it every frame, and it is private: a Cesium update may rename it
test("Cesium still has the shadow ranges", () => {
    expect(ShadowMap.toString()).toMatch(
        /this\._maximumCascadeDistances = \[25(\.0)?,/,
    );
});
