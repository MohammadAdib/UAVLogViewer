<!-- mounted into index.html's #app -->
<template>
    <div class="app-root">
        <router-view />
        <div class="toasts">
            <div v-if="updateReady" class="toast-note glass glass-strong">
                <span>A new version is ready.</span>
                <button
                    type="button"
                    class="ui-btn sm primary"
                    @click="updateSW(true)"
                >
                    Reload
                </button>
                <button
                    type="button"
                    class="ui-btn sm ghost"
                    @click="updateReady = false"
                >
                    Later
                </button>
            </div>
        </div>
    </div>
</template>

<script>
import { registerSW } from "virtual:pwa-register";
import { store } from "@/shared/stores/index.js";

export default {
    name: "App",
    data() {
        return {
            updateReady: false,
            updateSW: () => {},
        };
    },
    created() {
        // 'prompt' (vite.config.js): a new version never reloads the page under someone. With
        // no log open there is nothing to lose, so the main window updates straight away.
        this.updateSW = registerSW({
            immediate: true,
            onNeedRefresh: () => {
                if (!store.file && this.$route.name !== "Plot") {
                    this.updateSW(true);
                    return;
                }
                this.updateReady = true;
            },
        });
    },
};
</script>

<style>
.app-root {
    height: 100%;
}
</style>
