import ui from "@nuxt/ui/vue-plugin";
import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";

declare const __WORKSPACE__: boolean;

// The workspace runs on sample data until the server provides mail. Production builds
// drop this branch and show the server build at every address.
if (__WORKSPACE__ && location.pathname !== "/") {
  const { startWorkspace } = await import("./workspace/start");
  startWorkspace();
} else {
  createApp(App).use(ui).mount("#app");
}
