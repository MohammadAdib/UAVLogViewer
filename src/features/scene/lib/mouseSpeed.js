import {
    Cartesian2,
    Cartesian3,
    Cartographic,
    Matrix4,
    SceneMode,
    ScreenSpaceEventHandler,
    ScreenSpaceEventType,
} from "cesium";

// Closest distance (m) the speeds are scaled to. Not zero, or the camera could not leave the
// vehicle's centre again; small, so that zooming in on the vehicle ends there, not behind it.
const MIN_DISTANCE = 0.3;
// How much further than the vehicle the ground under the cursor is before a drag moves the view at
// the vehicle's distance instead of the ground's.
const FAR_GROUND = 2;
// Height (m) over the ground where such a drag stops going down
const MIN_HEIGHT = 1;
// A zoom glides on for about this many frames' worth of its last movement, at any frame rate
const GLIDE_FRAMES = 8;
// Cesium's inertia: exp(-(1 - coefficient) * INERTIA_RATE * seconds)
const INERTIA_RATE = 25;

// Cesium's zoom inertia (0 to 1) for frames of this length (s). Cesium moves the camera by a part
// of the last movement every frame, so with a fixed inertia one notch of the wheel goes twice as
// far on a 120 Hz screen as on a 60 Hz one.
export function zoomInertia(frameTime) {
    const inertia = 1 - 1 / (INERTIA_RATE * GLIDE_FRAMES * frameTime);
    return Math.min(0.8, Math.max(0, inertia));
}

// Keeps the mouse as sensitive next to the vehicle as it is from far away.
// Cesium takes the speed of a zoom or a drag from what is behind the cursor or the middle of the
// view. Next to a flying vehicle that is the ground far below, and one notch of the wheel went 30 m
// past a vehicle 6 m away. Here the vehicle's own distance limits them.
export class MouseSpeed {
    // vehiclePosition() returns where the vehicle is now (Cartesian3), or undefined
    constructor(viewer, vehiclePosition) {
        this.viewer = viewer;
        this.vehiclePosition = vehiclePosition;
        this.controller = viewer.scene.screenSpaceCameraController;
        this.panDepth = null; // distance (m) of the drag under way, if it is ours
        this.frameTime = 1 / 60;
        this.lastTick = null;

        // Cesium has no public setting for these two; its minimum is made for the globe
        // (20 m for a drag over the whole view)
        this.controller._minimumZoomRate =
            this.controller.zoomFactor * MIN_DISTANCE;
        this.removeTick = viewer.clock.onTick.addEventListener(() =>
            this.onTick(),
        );

        this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas);
        this.handler.setInputAction(
            ({ position }) => this.startDrag(position),
            ScreenSpaceEventType.LEFT_DOWN,
        );
        this.handler.setInputAction(
            (movement) => this.drag(movement),
            ScreenSpaceEventType.MOUSE_MOVE,
        );
        this.handler.setInputAction(() => {
            this.panDepth = null;
        }, ScreenSpaceEventType.LEFT_UP);
    }

    // every frame, drawn or not
    onTick() {
        const now = performance.now();
        if (this.lastTick !== null) {
            const elapsed = Math.min(0.1, (now - this.lastTick) / 1000);
            this.frameTime += (elapsed - this.frameTime) * 0.1;
        }
        this.lastTick = now;
        this.controller.inertiaZoom = zoomInertia(this.frameTime);
        this.controller._maximumZoomRate =
            this.controller.zoomFactor *
            Math.max(MIN_DISTANCE, this.vehicleDistance());
    }

    vehicleDistance() {
        const scene = this.viewer.scene;
        const position =
            scene.mode === SceneMode.SCENE3D && this.vehiclePosition();
        return position
            ? Cartesian3.distance(scene.camera.positionWC, position)
            : Number.POSITIVE_INFINITY;
    }

    startDrag(position) {
        this.panDepth = this.isNearVehicle(position)
            ? this.vehicleDepth()
            : null;
        // Cesium's own drag. Not turned on again at the end of ours: it would glide on.
        this.controller.enableRotate = this.panDepth === null;
    }

    // with the camera free: around a tracked vehicle a drag turns the camera, at the same speed
    // from any distance
    isNearVehicle(position) {
        const { scene } = this.viewer;
        const { camera, globe } = scene;
        const distance = this.vehicleDistance();
        if (
            !Number.isFinite(distance) ||
            !Matrix4.equals(camera.transform, Matrix4.IDENTITY)
        ) {
            return false;
        }
        const ground = globe.pick(camera.getPickRay(position), scene);
        return (
            !ground ||
            Cartesian3.distance(camera.positionWC, ground) >
                distance * FAR_GROUND
        );
    }

    // How far in front of the camera the vehicle is. At least half its distance, for a vehicle
    // beside or behind the camera.
    vehicleDepth() {
        const { camera } = this.viewer.scene;
        const toVehicle = Cartesian3.subtract(
            this.vehiclePosition(),
            camera.positionWC,
            new Cartesian3(),
        );
        return Math.max(
            Cartesian3.dot(toVehicle, camera.directionWC),
            Cartesian3.magnitude(toVehicle) / 2,
            MIN_DISTANCE,
        );
    }

    // moves the camera along the screen, so that the vehicle stays under the cursor
    drag({ startPosition, endPosition }) {
        if (this.panDepth === null || !this.controller.enableInputs) {
            return;
        }
        const { scene } = this.viewer;
        const { camera } = scene;
        const pixel = camera.frustum.getPixelDimensions(
            scene.drawingBufferWidth,
            scene.drawingBufferHeight,
            this.panDepth,
            scene.pixelRatio,
            new Cartesian2(),
        );
        const wasAbove = this.heightOverGround() >= 0;
        camera.moveLeft((endPosition.x - startPosition.x) * pixel.x);
        camera.moveUp((endPosition.y - startPosition.y) * pixel.y);
        const missing = MIN_HEIGHT - this.heightOverGround();
        if (wasAbove && missing > 0) {
            camera.move(
                scene.globe.ellipsoid.geodeticSurfaceNormal(camera.positionWC),
                missing,
            );
        }
    }

    // infinite where the ground isn't loaded
    heightOverGround() {
        const { camera, globe } = this.viewer.scene;
        const position = Cartographic.fromCartesian(camera.positionWC);
        return (
            position.height -
            (globe.getHeight(position) ?? Number.NEGATIVE_INFINITY)
        );
    }

    destroy() {
        this.removeTick();
        this.handler.destroy();
    }
}
