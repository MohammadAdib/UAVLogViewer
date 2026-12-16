import { Cartesian3 } from "cesium";

// The steps of the Graphics slider in the 3D settings, from the fastest to the best looking.
// density: pixels drawn for each screen pixel (over 1 the picture is scaled down, which smooths
// what antialiasing misses); Low draws at most one for each CSS pixel, as on a standard screen
// samples: antialiasing (MSAA); 1 is off, with the cheaper FXAA instead
// shadows: side (px) of each of the four shadow maps, 0 for none. 8192 would take 1 GB.
// detail: Cesium's screen space error of the ground, smaller loads sharper imagery
export const GRAPHICS_LEVELS = [
    {
        name: "Low",
        hint: "No shadows, for slow graphics cards",
        samples: 1,
        shadows: 0,
        detail: 3,
    },
    {
        name: "Medium",
        hint: "Simple shadows",
        density: 1,
        samples: 2,
        shadows: 2048,
        detail: 2,
    },
    {
        name: "High",
        hint: "Sharp shadows and ground",
        density: 1,
        samples: 4,
        shadows: 4096,
        detail: 1.5,
    },
    {
        name: "Ultra",
        hint: "Sharpest ground, smoothest edges; slower",
        density: 1.5,
        samples: 4,
        shadows: 4096,
        detail: 1,
    },
];
export const DEFAULT_GRAPHICS = 2;

const STORAGE_KEY = "graphicsQuality";
// How much of its light a surface in the shade keeps. Cesium's 0.3 is almost black.
const SHADE = 0.5;
// The first of the four shadow maps covers this much (m) in front of the camera in Cesium. Its
// whole resolution is for the vehicle when it ends right behind it.
const FIRST_SHADOW_RANGE = 25;

// the level chosen on an earlier visit
export function savedGraphics() {
    const level = Number.parseInt(
        globalThis.localStorage.getItem(STORAGE_KEY),
        10,
    );
    return GRAPHICS_LEVELS[level] ? level : DEFAULT_GRAPHICS;
}

export function saveGraphics(level) {
    globalThis.localStorage.setItem(STORAGE_KEY, level);
}

// Cesium's resolution scale (a factor on the screen's pixels) for a level
export function resolutionScale({ density }, pixelRatio) {
    if (density === undefined) {
        return Math.min(1, 1 / pixelRatio);
    }
    // a screen with small pixels needs less smoothing
    return Math.max(1, density / pixelRatio);
}

export class GraphicsQuality {
    // vehicleRange() returns how far from the camera the vehicle ends (m), or undefined
    constructor(viewer, vehicleRange) {
        this.viewer = viewer;
        viewer.shadowMap.maximumDistance = 10000;
        viewer.shadowMap.softShadows = true;
        viewer.shadowMap.darkness = SHADE;
        this.removePreRender = viewer.scene.preRender.addEventListener(() => {
            // Cesium has no public setting for it
            viewer.shadowMap._maximumCascadeDistances[0] = Math.min(
                FIRST_SHADOW_RANGE,
                vehicleRange() ?? FIRST_SHADOW_RANGE,
            );
        });
    }

    apply(index) {
        const level = GRAPHICS_LEVELS[index];
        const { viewer } = this;
        const { scene, shadowMap } = viewer;
        viewer.resolutionScale = resolutionScale(level, devicePixelRatio);
        scene.msaaSamples = level.samples;
        scene.postProcessStages.fxaa.enabled = level.samples === 1;
        viewer.shadows = level.shadows > 0;
        if (level.shadows > 0) {
            shadowMap.size = level.shadows;
        }
        scene.globe.maximumScreenSpaceError = level.detail;
        scene.requestRender();
    }

    destroy() {
        this.removePreRender();
    }
}

// the range GraphicsQuality asks for: a vehicle at position, span metres wide
export function rangeBehind(camera, position, span) {
    return position && Number.isFinite(span)
        ? Cartesian3.distance(camera.positionWC, position) + span
        : undefined;
}
