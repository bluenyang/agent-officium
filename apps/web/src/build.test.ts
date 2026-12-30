import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

// Vite keeps development branches if NODE_ENV says so. The sample workspace must still be gone.
it("leaves the sample workspace out of a build in a development environment", () => {
  const output = mkdtempSync(join(tmpdir(), "officium-build-"));
  try {
    execFileSync("pnpm", ["exec", "vite", "build", "--outDir", output, "--emptyOutDir"], {
      cwd: join(import.meta.dirname, ".."),
      env: { ...process.env, NODE_ENV: "development" },
      stdio: "pipe",
    });
    const scripts = readdirSync(output, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(output, file), "utf8"));
    expect(scripts.length).toBeGreaterThan(1);
    for (const script of scripts) expect(script).not.toMatch(/example\.com|받은편지함/);
  } finally {
    rmSync(output, { recursive: true });
  }
}, 60_000);
