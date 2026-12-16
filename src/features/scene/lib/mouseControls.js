import {
    CameraEventType,
    Cartesian2,
    Cartesian3,
    Cartographic,
    KeyboardEventModifier,
    Matrix4,
    SceneMode,
    ScreenSpaceEventHandler,
    ScreenSpaceEventType,
    Transforms,
} from "cesium";

// Closest distance (m) the speeds are scaled to. Not zero, or the camera could not leave the
// vehicle's centre again; small, so that zooming in on the vehicle ends there, not behind it.
const MIN_DISTANCE = 0.3;
// How much further than the vehicle the ground under the cursor is before a drag moves the view at
// the vehicle's distance instead of the ground's.
const FAR_GROUND = 2;
// Height (m) over the ground where a drag stops going down
const MIN_HEIGHT = 1;
// The camera looks at the vehicle when it is this close to the middle of the view (cosine of 5°)
const LOOKING_AT = 0.996;
// Turns around the middle of the view for a drag over its whole width, as many as Cesium's
const TURNS = 1.77;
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

// The mouse in the 3D view, where Cesium's own controls suit a globe but not a vehicle over it.
// Zoom and drag: Cesium takes their speed from what is behind the cursor or the middle of the view.
// Next to a flying vehicle that is the ground far below, and one notch of the wheel went 30 m past a
// vehicle 6 m away. Here the vehicle's own distance limits them.
// Turning (middle button, or Ctrl and the left or right one): Cesium turns the camera around the
// ground under the cursor, which swings it away from what it looks at. Here it turns around the
// middle of the view.
export class MouseControls {
    // vehiclePosition() returns where the vehicle is now (Cartesian3), or undefined
    constructor(viewer, vehiclePosition) {
        this.viewer = viewer;
        this.vehiclePosition = vehiclePosition;
        this.controller = viewer.scene.screenSpaceCameraController;
        this.panDepth = null; // distance (m) of the drag under way, if it is ours
        this.pivot = null; // what the view is being turned around, as a local frame
        this.frameTime = 1 / 60;
        this.lastTick = null;

        // Cesium has no public setting for these two; its minimum is made for the globe
        // (20 m for a drag over the whole view)
        this.controller._minimumZoomRate =
            this.controller.zoomFactor * MIN_DISTANCE;
        this.removeTick = viewer.clock.onTick.addEventListener(() =>
            this.onTick(),
        );

        // the mouse turns are ours (startTurn)
        this.controller.tiltEventTypes = CameraEventType.PINCH;

        this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas);
        this.listen();
    }

    listen() {
        const { CTRL } = KeyboardEventModifier;
        const {
            LEFT_DOWN,
            MIDDLE_DOWN,
            RIGHT_DOWN,
            LEFT_UP,
            MIDDLE_UP,
            RIGHT_UP,
            MOUSE_MOVE,
        } = ScreenSpaceEventType;
        const on = (action, type, modifier) =>
            this.handler.setInputAction(action, type, modifier);

        on(({ position }) => this.startDrag(position), LEFT_DOWN);
        on(() => this.startTurn(), MIDDLE_DOWN);
        on(() => this.startTurn(), LEFT_DOWN, CTRL);
        on(() => this.startTurn(), RIGHT_DOWN, CTRL);
        // Ctrl may be pressed or let go before the button is
        for (const modifier of [undefined, CTRL]) {
            on((movement) => this.move(movement), MOUSE_MOVE, modifier);
            for (const type of [LEFT_UP, MIDDLE_UP, RIGHT_UP]) {
                on(() => this.stop(), type, modifier);
            }
        }
    }

    move(movement) {
        if (!this.controller.enableInputs) {
            return;
        }
        if (this.pivot) {
            this.turn(movement);
        } else if (this.panDepth !== null) {
            this.drag(movement);
        }
    }

    stop() {
        this.panDepth = null;
        this.pivot = null;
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

    // Not around a tracked vehicle: Cesium turns the camera there, at the same speed from any
    // distance.
    isFree() {
        const { camera, mode } = this.viewer.scene;
        return (
            mode === SceneMode.SCENE3D &&
            Matrix4.equals(camera.transform, Matrix4.IDENTITY)
        );
    }

    isNearVehicle(position) {
        const distance = this.vehicleDistance();
        return (
            this.isFree() &&
            Number.isFinite(distance) &&
            this.groundDistance(position) > distance * FAR_GROUND
        );
    }

    // to the ground at this place in the view; infinite for the sky
    groundDistance(position) {
        const { scene } = this.viewer;
        const { camera, globe } = scene;
        const ground = globe.pick(camera.getPickRay(position), scene);
        return ground
            ? Cartesian3.distance(camera.positionWC, ground)
            : Number.POSITIVE_INFINITY;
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

    startTurn() {
        this.stop();
        if (!this.isFree()) {
            return;
        }
        const { camera, canvas, globe } = this.viewer.scene;
        const middle = new Cartesian2(
            canvas.clientWidth / 2,
            canvas.clientHeight / 2,
        );
        const ahead = Cartesian3.multiplyByScalar(
            camera.directionWC,
            this.pivotDistance(middle),
            new Cartesian3(),
        );
        this.pivot = Transforms.eastNorthUpToFixedFrame(
            Cartesian3.add(camera.positionWC, ahead, ahead),
            globe.ellipsoid,
        );
    }

    // how far in front of the camera it turns around: at the vehicle when the camera looks at it or
    // is next to it, else on the ground
    pivotDistance(middle) {
        const distance = this.vehicleDistance();
        const ground = this.groundDistance(middle);
        if (Number.isFinite(distance)) {
            const depth = this.vehicleDepth();
            if (depth > distance * LOOKING_AT || this.isNearVehicle(middle)) {
                return Math.min(depth, ground);
            }
        }
        // the sky, and no vehicle: around itself
        return Number.isFinite(ground) ? ground : MIN_DISTANCE;
    }

    turn({ startPosition, endPosition }) {
        const { camera, canvas } = this.viewer.scene;
        const angle = (pixels, size) => (TURNS * 2 * Math.PI * pixels) / size;
        const right = angle(
            startPosition.x - endPosition.x,
            canvas.clientWidth,
        );
        // up and down only go half as far round
        const up =
            angle(startPosition.y - endPosition.y, canvas.clientHeight) / 2;
        const height = this.heightOverGround();
        const { constrainedAxis } = camera;

        camera.lookAtTransform(this.pivot);
        camera.constrainedAxis = Cartesian3.UNIT_Z; // no roll, and not over the top
        camera.rotateRight(right);
        camera.rotateUp(up);
        const lower = this.heightOverGround();
        if (height >= 0 && lower < MIN_HEIGHT && lower < height) {
            camera.rotateUp(-up);
        }
        camera.constrainedAxis = constrainedAxis;
        camera.lookAtTransform(Matrix4.IDENTITY);
    }

    // moves the camera along the screen, so that the vehicle stays under the cursor
    drag({ startPosition, endPosition }) {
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
