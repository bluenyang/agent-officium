import ui from "@nuxt/ui/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const serverOrigin = process.env.SERVER_ORIGIN ?? "http://127.0.0.1:8080";

// Class merging has to know the token names of the design system. Otherwise it keeps
// conflicting Nuxt UI classes and mistakes text sizes such as text-label for colors.
const designTokens = {
  radius: ["badge", "control", "panel", "round"],
  text: ["page", "section", "subject", "body", "label", "row", "meta", "id"],
};

export default defineConfig({
  plugins: [
    vue(),
    ui({
      router: false,
      colorMode: false,
      ui: {
        tv: { twMergeConfig: { extend: { theme: designTokens } } },
        button: { slots: { base: "ao-btn min-h-target rounded-control font-bold" } },
      },
    }),
  ],
  server: {
    host: "127.0.0.1",
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    proxy: {
      "/api": serverOrigin,
      "/healthz": serverOrigin,
      "/readyz": serverOrigin,
    },
  },
});
