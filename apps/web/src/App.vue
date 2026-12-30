<script setup lang="ts">
import { onMounted, ref } from "vue";
import UButton from "@nuxt/ui/components/Button.vue";

type BuildState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; version: string; commit: string };

const build = ref<BuildState>({ status: "loading" });
// Keep the retry button mounted during a retry so that it retains keyboard focus.
const retrying = ref(false);

async function loadBuild() {
  build.value = { status: "loading" };
  try {
    const response = await fetch("/api/version", { signal: AbortSignal.timeout(10000) });
    if (!response.ok) {
      throw new Error("Server request failed");
    }

    const { version, commit } = await response.json();
    if (
      typeof version !== "string" ||
      !version.trim() ||
      typeof commit !== "string" ||
      !commit.trim()
    ) {
      throw new Error("Incomplete build information");
    }

    build.value = { status: "ready", version, commit };
  } catch {
    build.value = { status: "error" };
  }
}

async function retry() {
  if (retrying.value) return;
  retrying.value = true;
  await loadBuild();
  retrying.value = false;
}

onMounted(loadBuild);
</script>

<template>
  <main class="grid min-h-dvh place-items-center px-(--space-block) py-(--space-page)">
    <section class="ao-panel build-sheet" aria-labelledby="product">
      <h1 id="product" class="ao-brand type-wordmark" lang="en">
        <span class="ao-mark" aria-hidden="true"></span>Agent Officium
      </h1>
      <div role="status" aria-atomic="true">
        <p v-if="build.status === 'error'" class="ao-error build-error">
          Could not load the server build.
        </p>
        <template v-else>
          <p v-if="build.status === 'loading'" class="sr-only">Checking the server build…</p>
          <dl :aria-hidden="build.status === 'loading'">
            <div>
              <dt class="type-label">Server version</dt>
              <dd>
                <code v-if="build.status === 'ready'" class="type-id">{{ build.version }}</code>
                <span v-else class="placeholder"></span>
              </dd>
            </div>
            <div>
              <dt class="type-label">Commit</dt>
              <dd>
                <code v-if="build.status === 'ready'" class="type-id">{{ build.commit }}</code>
                <span v-else class="placeholder"></span>
              </dd>
            </div>
          </dl>
        </template>
      </div>
      <UButton
        v-if="build.status === 'error' || retrying"
        class="bg-primary px-(--space-block) text-label text-on-primary hover:bg-primary-hover active:bg-primary-hover"
        data-kind="primary"
        type="button"
        :aria-disabled="retrying"
        @click="retry"
      >
        Try again
      </UButton>
    </section>
  </main>
</template>
