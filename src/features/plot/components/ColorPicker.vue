<template>
    <div class="color-picker">
        <button
            type="button"
            class="color-picker-trigger"
            :aria-expanded="open"
            :aria-label="'Color: ' + modelValue"
            v-bind="$attrs"
            @click="toggle"
        >
            <span
                class="color-picker-swatch"
                :style="{ backgroundColor: modelValue }"
            ></span>
        </button>
        <div v-if="open" class="color-picker-panel">
            <div class="color-picker-grid">
                <button
                    v-for="color in colors"
                    :key="color"
                    type="button"
                    class="color-picker-item"
                    :class="{ selected: color === modelValue }"
                    :aria-label="color"
                    @click="selectColor(color)"
                >
                    <span
                        class="color-picker-swatch color-picker-swatch-lg"
                        :style="{ backgroundColor: color }"
                    ></span>
                </button>
            </div>
            <div class="color-picker-custom">
                <label>
                    <i class="fa-solid fa-palette" aria-hidden="true"></i>
                    <span>Custom...</span>
                    <input
                        type="color"
                        :value="modelValue"
                        @input="handleCustom"
                    />
                </label>
            </div>
        </div>
    </div>
</template>

<script>
export default {
    name: "ColorPicker",
    inheritAttrs: false,
    props: {
        modelValue: { type: String, default: "" },
        colors: { type: Array, default: () => [] },
    },
    emits: ["update:modelValue"],
    data() {
        return {
            open: false,
        };
    },
    mounted() {
        document.addEventListener("mousedown", this.handleClickOutside);
        document.addEventListener("keydown", this.handleEscape);
    },
    beforeUnmount() {
        document.removeEventListener("mousedown", this.handleClickOutside);
        document.removeEventListener("keydown", this.handleEscape);
    },
    methods: {
        toggle() {
            this.open = !this.open;
        },
        close() {
            this.open = false;
        },
        selectColor(color) {
            this.$emit("update:modelValue", color);
            this.close();
        },
        handleCustom(event) {
            this.$emit("update:modelValue", event.target.value);
            this.close();
        },
        handleClickOutside(event) {
            if (this.$el && !this.$el.contains(event.target)) {
                this.close();
            }
        },
        handleEscape(event) {
            if (event.key === "Escape" && this.open) {
                this.close();
            }
        },
    },
};
</script>

<style scoped>
.color-picker {
    position: relative;
    flex-shrink: 0;
}

.color-picker-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--well);
    cursor: pointer;
    transition: border-color 0.15s;
}

.color-picker-trigger:hover {
    border-color: var(--line-2);
}

.color-picker-trigger:focus-visible {
    border-color: rgb(var(--accent-rgb) / 60%);
    outline: none;
}

.color-picker-swatch {
    display: block;
    width: 12px;
    height: 12px;
    border-radius: 4px;
}

.color-picker-swatch-lg {
    width: 16px;
    height: 16px;
}

.color-picker-panel {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 1000;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--glass-strong);
    box-shadow: 0 10px 40px -10px rgb(0 0 0 / 60%);
    backdrop-filter: blur(18px) saturate(1.4);
    animation: pop 0.14s ease-out;
}

.color-picker-grid {
    display: grid;
    grid-template-columns: repeat(3, auto);
    gap: 4px;
    padding: 6px;
}

.color-picker-item {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: transparent;
    cursor: pointer;
}

.color-picker-item:hover,
.color-picker-item.selected {
    background: rgb(255 255 255 / 9%);
}

.color-picker-item.selected {
    box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 50%);
}

.color-picker-item:focus-visible {
    box-shadow: inset 0 0 0 2px rgb(var(--accent-rgb) / 60%);
    outline: none;
}

.color-picker-custom {
    padding: 6px;
    border-top: 1px solid var(--line);
}

.color-picker-custom label {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: 8px;
    color: var(--text);
    font-size: 12.5px;
    line-height: 1.6;
    cursor: pointer;
}

.color-picker-custom label i {
    margin: 0;
    color: var(--accent);
}

.color-picker-custom label:hover {
    background: rgb(255 255 255 / 7%);
}

.color-picker-custom input[type="color"] {
    position: absolute;
    width: 0;
    height: 0;
    opacity: 0;
}
</style>
