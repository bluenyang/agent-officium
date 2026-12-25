import ui from "@nuxt/ui/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const serverOrigin = process.env.SERVER_ORIGIN ?? "http://127.0.0.1:8080";

export default defineConfig({
  plugins: [vue(), ui({ router: false, colorMode: false })],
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
