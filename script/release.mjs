import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const core = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const rcTag = /^v(.+)-rc\.(0|[1-9]\d*)$/;

function compareVersions(a, b) {
  const right = b.split(".");
  for (const [index, component] of a.split(".").entries()) {
    const diff = BigInt(component) - BigInt(right[index]);
    if (diff !== 0n) return diff > 0n ? 1 : -1;
  }
  return 0;
}

function increment(base, type) {
  const index = ["major", "minor", "patch"].indexOf(type);
  if (index === -1) throw new Error("Invalid release type");
  const parts = base.split(".").map(BigInt);
  parts[index]++;
  return parts.fill(0n, index + 1).join(".");
}

function validIdentifier(part) {
  return /^[0-9A-Za-z-]+$/.test(part) && !/^0\d+$/.test(part);
}

export function resolveVersion(tags, { type = "patch", version = "", suffix = "" }) {
  const stable = tags.filter((tag) => tag.startsWith("v") && core.test(tag.slice(1)));
  const latest =
    stable
      .map((tag) => tag.slice(1))
      .sort(compareVersions)
      .at(-1) ?? "0.0.0";
  const candidates = new Map();
  for (const tag of tags) {
    const match = rcTag.exec(tag);
    if (!match || !core.test(match[1])) continue;
    const number = BigInt(match[2]);
    if (number > (candidates.get(match[1]) ?? -1n)) candidates.set(match[1], number);
  }

  let base = version.replace(/^v/, "");
  if (!version) {
    if (type === "rc") {
      const next = [...candidates.keys()].sort(compareVersions).at(-1);
      base = next && compareVersions(next, latest) > 0 ? next : increment(latest, "patch");
    } else {
      base = increment(latest, type);
    }
  }
  if (!core.test(base)) throw new Error("Expected X.Y.Z or vX.Y.Z");
  if (!suffix && type === "rc") suffix = "rc." + ((candidates.get(base) ?? 0n) + 1n);
  if (suffix && !suffix.split(".").every(validIdentifier)) {
    throw new Error("Invalid SemVer prerelease identifier");
  }
  const result = suffix ? base + "-" + suffix : base;
  if (result.length > 128) throw new Error("Container tag exceeds 128 characters");
  return { version: result, base, suffix, latest: !suffix && compareVersions(base, latest) >= 0 };
}

// Validate all existing artifacts before the first external write.
export function publicationSteps(release, sha, { tag, image, draft, latest }) {
  if (tag && tag !== sha) throw new Error("Tag points to another commit");
  if (image && image !== sha) throw new Error("Image belongs to another commit");
  if (draft && (!draft.draft || draft.target_commitish !== sha)) {
    throw new Error("Existing release is public or targets another commit");
  }
  const steps = [];
  if (!tag) steps.push("tag");
  if (!image) steps.push("image");
  if (!draft) steps.push("draft");
  if (release.latest && (!image || latest !== image)) steps.push("latest");
  return steps;
}

function output(command, ...args) {
  return execFileSync(command, args, { encoding: "utf8" }).trim();
}

function run(command, ...args) {
  execFileSync(command, args, { stdio: "inherit" });
}

function note(message) {
  console.log(message);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + "\n\n");
  }
}

function pull(reference) {
  const result = spawnSync("docker", ["pull", "--quiet", reference], { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (/manifest unknown|manifest_unknown|: not found/i.test(result.stderr)) return null;
    throw new Error(result.stderr || "Could not inspect " + reference);
  }
  const [details] = JSON.parse(output("docker", "image", "inspect", reference));
  const sha = details.Config.Labels?.["org.opencontainers.image.revision"];
  if (!sha) throw new Error("Missing image revision on " + reference);
  return { id: details.Id, sha };
}

function publish(release, sha, image, localImage) {
  const tag = "v" + release.version;
  const reference = image + ":" + release.version;
  const latest = image + ":latest";
  const repo = "repos/" + process.env.GITHUB_REPOSITORY;
  const tagRef = "refs/tags/" + tag;
  const tagSha = output("git", "tag", "--list", tag)
    ? output("git", "rev-parse", tagRef + "^{commit}")
    : null;
  const pages = output("gh", "api", "--paginate", "--slurp", repo + "/releases?per_page=100");
  const releases = JSON.parse(pages)
    .flat()
    .filter((entry) => entry.tag_name === tag);
  if (releases.length > 1) throw new Error("Multiple releases exist for " + tag);

  execFileSync("docker", ["login", "ghcr.io", "-u", process.env.GITHUB_ACTOR, "--password-stdin"], {
    input: process.env.GH_TOKEN,
  });
  const existing = pull(reference);
  const current = release.latest ? pull(latest) : null;
  const steps = publicationSteps(release, sha, {
    tag: tagSha,
    image: existing?.sha,
    draft: releases[0],
    latest: current?.id === existing?.id ? current?.sha : null,
  });
  const actions = {
    tag() {
      run("gh", "api", repo + "/git/refs", "-f", "ref=" + tagRef, "-f", "sha=" + sha);
    },
    image() {
      run("docker", "tag", localImage, reference);
      run("docker", "push", reference);
    },
    draft() {
      const flags = release.suffix ? ["--prerelease"] : [];
      run(
        "gh",
        "release",
        "create",
        tag,
        "--target",
        sha,
        "--verify-tag",
        "--draft",
        "--generate-notes",
        "--title",
        tag,
        ...flags,
      );
    },
    latest() {
      run("docker", "tag", reference, latest);
      run("docker", "push", latest);
    },
  };
  for (const step of steps) {
    actions[step]();
    note("Completed " + step);
  }
  if (!steps.length) note("All artifacts already exist for this commit.");
}

function main() {
  const env = process.env;
  const sha = output("git", "rev-parse", "HEAD");
  const dryRun = env.DRY_RUN !== "false";
  if (!dryRun) {
    if (env.GITHUB_REF !== "refs/heads/master" || env.GITHUB_SHA !== sha || !env.GH_TOKEN) {
      throw new Error("Publishing requires a verified master workflow run");
    }
    const autoVersion = !env.VERSION || (env.RELEASE_TYPE === "rc" && !env.VERSION_SUFFIX);
    if (Number(env.GITHUB_RUN_ATTEMPT) > 1 && autoVersion) {
      throw new Error("Retry with an explicit version and suffix from the previous run summary");
    }
  }
  const tags = output("git", "tag", "--merged", sha).split("\n");
  const release = resolveVersion(tags, {
    type: env.RELEASE_TYPE,
    version: env.VERSION,
    suffix: env.VERSION_SUFFIX,
  });
  const image = "ghcr.io/" + (env.GITHUB_REPOSITORY ?? "bluenyang/agent-officium").toLowerCase();
  const localImage = "officium-build:" + sha;
  note("Building " + release.version + " at " + sha);
  note(
    "Retry on the same commit with release_type=patch, version=" +
      release.base +
      ", version_suffix=" +
      release.suffix,
  );
  run(
    "docker",
    "build",
    "--file",
    "docker/Dockerfile",
    "--tag",
    localImage,
    "--build-arg",
    "VERSION=" + release.version,
    "--build-arg",
    "COMMIT=" + sha,
    "--label",
    "org.opencontainers.image.revision=" + sha,
    "--label",
    "org.opencontainers.image.source=https://github.com/" + image.slice("ghcr.io/".length),
    ".",
  );
  if (dryRun) note("Dry run completed.");
  else publish(release, sha, image, localImage);
}

if (import.meta.main) main();
