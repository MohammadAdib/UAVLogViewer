<!-- Until a log is open, a file dropped anywhere on the page opens (the browser would otherwise
     open the file itself, leaving the app). Nothing shows except while a file is dragged over the
     page. The file manager (SideBarFileManager.vue) loads it, from the open-log-file event. -->
<template>
    <div class="drop" :class="{ show: dragging }">
        <div>Drop to open the log</div>
    </div>
</template>

<script>
export default {
    name: "LogDrop",
    data() {
        return { dragging: false };
    },
    mounted() {
        globalThis.addEventListener("dragover", this.onDragOver);
        globalThis.addEventListener("dragleave", this.onDragLeave);
        globalThis.addEventListener("drop", this.onDrop);
    },
    beforeUnmount() {
        globalThis.removeEventListener("dragover", this.onDragOver);
        globalThis.removeEventListener("dragleave", this.onDragLeave);
        globalThis.removeEventListener("drop", this.onDrop);
    },
    methods: {
        onDragOver(event) {
            if (event.dataTransfer?.types.includes("Files")) {
                event.preventDefault();
                this.dragging = true;
            }
        },
        onDragLeave(event) {
            // leaving the window, not moving from one element to another
            if (event.relatedTarget === null) {
                this.dragging = false;
            }
        },
        onDrop(event) {
            this.dragging = false;
            // the sidebar's drop zone takes its own drops
            if (event.defaultPrevented) {
                return;
            }
            const file = event.dataTransfer?.files?.[0];
            if (file) {
                event.preventDefault();
                this.$eventHub.$emit("open-log-file", file);
            }
        },
    },
};
</script>

<style scoped>
.drop {
    position: fixed;
    inset: 0;
    z-index: 3000;
    display: grid;
    place-items: center;
    background: rgb(10 11 16 / 60%);
    backdrop-filter: blur(6px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s;
}

.drop.show {
    opacity: 1;
}

/* a gradient frame around the window, its hue turning */
.drop::before {
    content: "";
    position: absolute;
    inset: 14px;
    padding: 2px;
    border-radius: 22px;
    background: var(--grad);
    mask:
        linear-gradient(#000 0 0) content-box exclude,
        linear-gradient(#000 0 0);
    animation: hue 3s linear infinite;
}

.drop div {
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.02em;
}
</style>
