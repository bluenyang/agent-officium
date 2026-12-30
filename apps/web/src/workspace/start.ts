import ui from "@nuxt/ui/vue-plugin";
import { createApp } from "vue";
import { createWebHistory } from "vue-router";
import { sourceKey } from "./data/source";
import { previewSource } from "./data/preview";
import { createWorkspaceRouter } from "./router";
import WorkspaceShell from "./WorkspaceShell.vue";
import "./workspace.css";

export function startWorkspace() {
  document.documentElement.lang = "ko";
  createApp(WorkspaceShell)
    .use(ui)
    .use(createWorkspaceRouter(createWebHistory()))
    .provide(sourceKey, previewSource(new URLSearchParams(location.search)))
    .mount("#app");
}
