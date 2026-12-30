import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const serverAddress = "127.0.0.1:43156";
const webPort = "43157";
const builtAddress = "127.0.0.1:43158";
const baseURL = `http://127.0.0.1:${webPort}`;

export default defineConfig({
  use: {
    baseURL,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    },
  },
  webServer: [
    {
      command: "go -C apps/server run .",
      cwd: root,
      env: { LISTEN_ADDR: serverAddress, ALLOWED_CIDR: "127.0.0.1/32" },
      url: `http://${serverAddress}/readyz`,
      timeout: 120000,
    },
    {
      command: "pnpm --dir apps/web dev",
      cwd: root,
      env: { WEB_PORT: webPort, SERVER_ORIGIN: `http://${serverAddress}` },
      url: baseURL,
    },
    {
      // The release binary with its embedded web build, for production.spec.ts.
      command: "bash script/build.sh && exec bin/officium",
      cwd: root,
      env: { LISTEN_ADDR: builtAddress, ALLOWED_CIDR: "127.0.0.1/32" },
      url: `http://${builtAddress}/readyz`,
      timeout: 180000,
    },
  ],
});
