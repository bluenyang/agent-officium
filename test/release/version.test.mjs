import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { publicationSteps, resolveVersion } from "../../script/release.mjs";

test("automatic increments use the largest stable SemVer tag", () => {
  const tags = ["v1.10.2", "v1.9.8", "v3.0.0-rc.1", "backup", "v01.11.1"];
  assert.equal(resolveVersion([], {}).version, "0.0.1");
  assert.equal(resolveVersion(tags, { type: "major" }).version, "2.0.0");
  assert.equal(resolveVersion(tags, { type: "minor" }).version, "1.11.0");
  assert.equal(resolveVersion(tags, { type: "patch" }).version, "1.10.3");
  assert.equal(resolveVersion(tags, { version: "v1.0.0" }).latest, false);
});

test("RC advances the highest pending candidate and restarts after stable", () => {
  const tags = ["v1.0.0", "v1.1.0-rc.12", "v1.1.0-rc.9", "v1.0.2-rc.99"];
  assert.equal(resolveVersion(tags, { type: "rc" }).version, "1.1.0-rc.13");
  assert.equal(resolveVersion(["v2.0.0-rc.0"], { type: "rc" }).version, "2.0.0-rc.1");
  assert.equal(resolveVersion([...tags, "v1.1.0"], { type: "rc" }).version, "1.1.1-rc.1");
  assert.equal(resolveVersion(tags, { type: "rc", version: "v1.0.2" }).version, "1.0.2-rc.100");
  assert.equal(resolveVersion(tags, { type: "rc", suffix: "beta.3" }).version, "1.1.0-beta.3");
});

test("explicit version and suffix override increments and exclude latest", () => {
  const options = { type: "major", version: "v2.2.2", suffix: "beta-1.2" };
  const release = resolveVersion([], options);
  assert.equal(release.version, "2.2.2-beta-1.2");
  assert.equal(release.latest, false);
  assert.deepEqual(publicationSteps(release, "abc", {}), ["tag", "image", "draft"]);
});

test("rejects malformed input before starting a build", () => {
  for (const version of ["v", "01.0.1", "1.2", "1.2.3+build", "1.2.3-test", "v1.0.0;"]) {
    assert.throws(() => resolveVersion([], { version }));
  }
  for (const suffix of ["rc..1", "rc.01", "rc/", "+build", "x".repeat(128)]) {
    assert.throws(() => resolveVersion([], { suffix }));
  }
});

test("resume only missing steps for the same commit", () => {
  const release = resolveVersion([], {});
  const state = {};
  const plan = () => publicationSteps(release, "abc", state);
  assert.deepEqual(plan(), ["tag", "image", "draft", "latest"]);
  state.tag = "abc";
  assert.deepEqual(plan(), ["image", "draft", "latest"]);
  state.image = "abc";
  assert.deepEqual(plan(), ["draft", "latest"]);
  state.draft = { draft: true, target_commitish: "abc" };
  assert.deepEqual(plan(), ["latest"]);
  state.latest = "abc";
  assert.deepEqual(plan(), []);
});

test("rejects conflicting remote artifacts before writing", () => {
  const release = resolveVersion([], {});
  for (const state of [
    { tag: "def" },
    { image: "def" },
    { draft: { draft: true, target_commitish: "def" } },
    { draft: { draft: false, target_commitish: "abc" } },
  ]) {
    assert.throws(() => publicationSteps(release, "abc", state));
  }
});

test("local dry run builds the initial version without invoking any publish command", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "officium-release-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // Limit PATH to the two allowed commands. Unexpected arguments also fail the test.
  writeFileSync(
    join(dir, "git"),
    `#!/bin/sh
case "$*" in
  "rev-parse HEAD") echo abc ;;
  "tag --merged abc") exit 0 ;;
  *) exit 1 ;;
esac
`,
    { mode: 0o755 },
  );
  writeFileSync(
    join(dir, "docker"),
    `#!/bin/sh
test "$1" = build || exit 1
echo "$@"
`,
    { mode: 0o755 },
  );
  const log = execFileSync(process.execPath, ["script/release.mjs"], {
    env: { PATH: dir },
    encoding: "utf8",
  });
  assert.match(log, /--build-arg VERSION=0\.0\.1 --build-arg COMMIT=abc/);
  assert.match(log, /Dry run completed/);
});
