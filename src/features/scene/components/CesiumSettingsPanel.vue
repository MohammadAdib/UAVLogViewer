<template>
    <div class="cesium-settings-defaultContainer glass glass-strong">
        <div class="settings-head">
            <h3>3D view</h3>
            <button
                type="button"
                class="ui-btn ghost icon sm"
                title="Close"
                @click="$emit('close')"
            >
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
        <div class="settings-body">
            <section class="group">
                <h4 class="ui-heading">Show</h4>
                <label class="set-row">
                    <span
                        ><i class="fa-solid fa-location-dot"></i>
                        Waypoints</span
                    >
                    <span class="ui-switch"
                        ><input
                            v-model="state.showWaypoints"
                            type="checkbox" /><i></i
                    ></span>
                </label>
                <label class="set-row">
                    <span><i class="fa-solid fa-route"></i> Trajectory</span>
                    <span class="ui-switch"
                        ><input
                            v-model="state.showTrajectory"
                            type="checkbox" /><i></i
                    ></span>
                </label>
            </section>
            <section class="group">
                <h4 class="ui-heading">Graphics</h4>
                <div class="set-row stack">
                    <div class="control-row">
                        <label for="settings-graphics" class="grow"
                            ><i class="fa-solid fa-sun"></i> Quality</label
                        >
                        <span class="level-name">{{ graphics.name }}</span>
                    </div>
                    <input
                        id="settings-graphics"
                        v-model.number="state.graphicsQuality"
                        class="ui-range"
                        :style="{
                            '--p': percent(
                                state.graphicsQuality,
                                0,
                                lastGraphics,
                            ),
                        }"
                        :aria-valuetext="graphics.name"
                        type="range"
                        min="0"
                        :max="lastGraphics"
                        step="1"
                    />
                    <p class="hint">{{ graphics.hint }}</p>
                </div>
            </section>
            <section class="group">
                <h4 class="ui-heading">Vehicle</h4>
                <!-- an STL in place of the built-in model, kept for later visits -->
                <div class="set-row stack">
                    <span><i class="fa-solid fa-plane-up"></i> Model</span>
                    <div class="control-row">
                        <span class="model-name" :title="modelName">{{
                            modelName
                        }}</span>
                        <button
                            type="button"
                            class="ui-btn sm"
                            title="An STL with the nose toward −X and Z up, as Mission Planner's; the Wingspan below sets its size"
                            :disabled="modelBusy"
                            @click="$refs.stlInput.click()"
                        >
                            <i class="fa-solid fa-arrow-up-from-bracket"></i>
                            Upload STL
                        </button>
                        <button
                            v-if="state.customModel"
                            type="button"
                            class="ui-btn sm icon"
                            title="Back to the default model"
                            :disabled="modelBusy"
                            @click="clearModel"
                        >
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                        <input
                            ref="stlInput"
                            class="visually-hidden"
                            type="file"
                            accept=".stl,model/stl"
                            aria-label="Vehicle model (STL)"
                            @change="uploadModel"
                        />
                    </div>
                    <p v-if="modelError" class="model-error">
                        {{ modelError }}
                    </p>
                </div>
                <!-- the sliders for quick changes, the fields for exact values -->
                <div class="set-row stack">
                    <label for="settings-wingspan"
                        ><i class="fa-solid fa-jet-fighter"></i> Wingspan
                        (m)</label
                    >
                    <div class="control-row">
                        <input
                            v-model="state.modelScale"
                            class="ui-range"
                            :style="{
                                '--p': percent(state.modelScale, 0.1, 15),
                            }"
                            aria-label="Wingspan slider"
                            type="range"
                            min="0.1"
                            max="15"
                            step="0.01"
                        />
                        <input
                            id="settings-wingspan"
                            v-model="state.modelScale"
                            class="ui-input wingspan-text"
                            size="5"
                            type="text"
                        />
                    </div>
                </div>
                <div class="set-row stack">
                    <label for="settings-offset"
                        ><i class="fa-solid fa-arrows-up-down"></i> Altitude
                        offset (m)</label
                    >
                    <div class="control-row">
                        <input
                            v-model="state.heightOffset"
                            class="ui-range"
                            :style="{
                                '--p': percent(state.heightOffset, -5000, 5000),
                            }"
                            aria-label="Altitude offset slider"
                            type="range"
                            min="-5000"
                            max="5000"
                            step="0.1"
                        />
                        <input
                            id="settings-offset"
                            v-model="state.heightOffset"
                            class="ui-input wingspan-text"
                            size="5"
                            type="number"
                        />
                    </div>
                </div>
            </section>
            <section class="group">
                <h4 class="ui-heading">Sources</h4>
                <div class="set-row stack">
                    <label for="settings-trajectory"
                        ><i class="fa-solid fa-map"></i> Trajectory</label
                    >
                    <div class="control-row">
                        <select
                            id="settings-trajectory"
                            v-model="state.trajectorySource"
                            class="ui-select"
                        >
                            <option
                                v-for="item in state.trajectorySources"
                                :key="item"
                            >
                                {{ item }}
                            </option>
                        </select>
                        <button
                            type="button"
                            class="ui-btn sm icon"
                            title="Compare another source"
                            @click="addComparison"
                        >
                            <i class="fa-solid fa-plus"></i>
                        </button>
                    </div>
                    <!-- each comparison: its colour, its source -->
                    <div
                        v-for="(src, idx) in state.comparisonTrajectories"
                        :key="'cmp' + idx"
                        class="control-row"
                    >
                        <span
                            class="traj-color-swatch"
                            :style="{ backgroundColor: comparisonColor(idx) }"
                        ></span>
                        <select
                            class="ui-select"
                            :aria-label="'Comparison source ' + (idx + 1)"
                            :value="src"
                            @change="updateComparison(idx, $event.target.value)"
                        >
                            <option
                                v-for="item in state.trajectorySources"
                                :key="item"
                            >
                                {{ item }}
                            </option>
                        </select>
                        <button
                            type="button"
                            class="ui-btn sm icon"
                            title="Remove comparison"
                            @click="removeComparison(idx)"
                        >
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                </div>
                <div class="set-row stack">
                    <label for="settings-attitude"
                        ><i class="fa-solid fa-compass"></i> Attitude</label
                    >
                    <select
                        id="settings-attitude"
                        v-model="state.attitudeSource"
                        class="ui-select"
                    >
                        <option v-for="item in attitudeSources" :key="item">
                            {{ item }}
                        </option>
                    </select>
                </div>
            </section>
            <section class="group">
                <h4 class="ui-heading">Water</h4>
                <button
                    type="button"
                    class="ui-btn sm block"
                    title="Draw the depth under the vehicle from its rangefinder (RFND)"
                    @click="$emit('bathymetry')"
                >
                    <i class="fa-solid fa-water"></i> Draw bathymetry
                </button>
            </section>
        </div>
    </div>
</template>

<script>
import { store } from "@/shared/stores/index.js";
import { GRAPHICS_LEVELS } from "@/features/scene/lib/graphicsQuality.js";
import {
    clearVehicleModel,
    setVehicleModel,
} from "@/features/scene/lib/vehicleModel.js";

export default {
    name: "CesiumSettingsPanel",
    emits: ["close", "bathymetry"],
    data() {
        return {
            state: store,
            modelBusy: false,
            modelError: "",
            lastGraphics: GRAPHICS_LEVELS.length - 1,
        };
    },
    computed: {
        graphics() {
            return GRAPHICS_LEVELS[this.state.graphicsQuality];
        },
        modelName() {
            return this.state.customModel?.name ?? "Default";
        },
        attitudeSources() {
            return [
                ...this.state.attitudeSources.quaternions,
                ...this.state.attitudeSources.eulers,
            ];
        },
    },
    methods: {
        async uploadModel(event) {
            const file = event.target.files[0];
            // the same file can be chosen again
            event.target.value = "";
            if (!file) {
                return;
            }
            this.modelBusy = true;
            this.modelError = "";
            try {
                await setVehicleModel(file);
            } catch (e) {
                this.modelError = e.message;
            } finally {
                this.modelBusy = false;
            }
        },
        async clearModel() {
            this.modelError = "";
            await clearVehicleModel();
        },
        // how far a slider's value is along it, for its filled part
        percent(value, min, max) {
            const number = Number.parseFloat(value);
            if (Number.isNaN(number)) {
                return "0%";
            }
            const p = ((number - min) / (max - min)) * 100;
            return `${Math.min(100, Math.max(0, p))}%`;
        },
        comparisonColor(idx) {
            const colors = this.state.comparisonTrajectoryColors;
            return colors[idx % colors.length];
        },
        addComparison() {
            // Default the new row to the first source not already shown.
            const used = new Set([
                this.state.trajectorySource,
                ...this.state.comparisonTrajectories,
            ]);
            const next =
                this.state.trajectorySources.find((s) => !used.has(s)) ||
                this.state.trajectorySources[0] ||
                "";
            this.state.comparisonTrajectories.push(next);
        },
        removeComparison(idx) {
            this.state.comparisonTrajectories.splice(idx, 1);
        },
        updateComparison(idx, value) {
            this.state.comparisonTrajectories[idx] = value;
        },
    },
};
</script>

<style scoped>
.cesium-settings-defaultContainer {
    display: flex;
    flex-direction: column;
    width: 320px;
    max-width: calc(100vw - 48px);
    max-height: calc(100% - 140px);
    color: var(--text);
    font-size: 12.5px;
}

.settings-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 8px 4px 16px;
}

.settings-head h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
}

/* scrolls when the comparison sources make it taller than the 3D view leaves room for */
.settings-body {
    max-height: 60vh;
    padding: 0 16px 12px;
    overflow-y: auto;
}

.group {
    padding: 12px 0 8px;
    border-bottom: 1px solid var(--line);
}

.group:last-child {
    border-bottom: 0;
}

/* not .row and .col: those are Bootstrap's grid */
.set-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 32px;
    margin: 0;
    color: var(--muted);
    cursor: pointer;
}

.set-row.stack {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
    padding: 3px 0;
    cursor: default;
}

.set-row .fa-solid {
    width: 16px;
    margin: 0 4px 0 0;
    text-align: center;
}

.control-row {
    display: flex;
    align-items: center;
    gap: 8px;
}

.grow {
    flex: 1;
}

.level-name {
    color: var(--text);
    font-weight: 600;
}

.hint {
    margin: 0;
    font-size: 12px;
}

.control-row .ui-range,
.control-row .ui-select {
    flex: 1;
    min-width: 0;
}

.ui-select {
    width: 100%;
}

/* wide enough for an offset such as -2672.92 */
.control-row .wingspan-text {
    flex: 0 0 78px;
    width: 78px;
    height: 28px;
    font: 12px var(--mono);
    text-align: right;
}

.ui-btn.sm.icon i {
    color: var(--accent);
}

.model-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--text);
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.model-error {
    margin: 0;
    color: var(--danger);
    font-size: 12px;
}

.traj-color-swatch {
    flex: 0 0 auto;
    width: 12px;
    height: 12px;
    border-radius: 4px;
}
</style>
