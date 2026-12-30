import ui from "@nuxt/ui/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const serverOrigin = process.env.SERVER_ORIGIN ?? "http://127.0.0.1:8080";

// Class merging has to know the token names of the design system. Otherwise it keeps
// conflicting Nuxt UI classes and mistakes text sizes such as text-label for colors.
const designTokens = {
  radius: ["badge", "control", "panel", "round"],
  text: ["page", "section", "subject", "body", "label", "row", "meta", "id", "wordmark"],
};

export default defineConfig(({ command }) => ({
  // `import.meta.env.DEV` follows NODE_ENV, so a build could still turn it on.
  define: { __WORKSPACE__: JSON.stringify(command === "serve") },
  plugins: [
    vue(),
    ui({
      router: false,
      colorMode: false,
      // Bundle the icons in use. Nothing is requested from an icon service.
      icon: { clientBundle: { scan: command === "serve" } },
      ui: {
        // Variants outrank these slots. Inputs and dialogs are styled in workspace/components.
        tv: { twMergeConfig: { extend: { theme: designTokens } } },
        button: { slots: { base: "ao-btn min-h-target rounded-control font-bold" } },
        formField: {
          slots: {
            label: "text-label font-bold text-foreground",
            container: "mt-(--space-inline)",
            help: "mt-(--space-mark) text-meta text-muted",
            error: "mt-(--space-mark) text-row text-error",
          },
        },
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
}));
