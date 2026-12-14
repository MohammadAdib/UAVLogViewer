import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";
import { eventHub } from "@/shared/lib/eventHub.js";
import { initLeapSeconds } from "@/shared/lib/datetools.js";
import "@/features/widgets/core/widget.css";

// Bootstrap 5 styles; the few components the app needs are in shared/ui
import "bootstrap/dist/css/bootstrap.min.css";
import { collapseToggle } from "@/shared/ui/collapseToggle.js";
// Icons bundled with the app (no CDN, works offline)
import "@fortawesome/fontawesome-free/css/all.css";
// the dark theme, after Bootstrap so that it wins
import "./theme.css";

// Fetch leap-seconds.list before mounting so log parsing uses the
// runtime table. Falls back to the built-in one on failure, so the
// app always mounts.
await initLeapSeconds();

const app = createApp(App);
app.use(router);
app.directive("collapse-toggle", collapseToggle);
app.config.globalProperties.$eventHub = eventHub;
app.mount("#app");

// Installed, the app is an "Open with…" target for logs (file_handlers in vite.config.js). After
// mounting, so that the file manager is there to take the file.
if ("launchQueue" in globalThis) {
    globalThis.launchQueue.setConsumer(async ({ files }) => {
        if (files?.length) {
            eventHub.$emit("open-log-file", await files[0].getFile());
        }
    });
}
