<script setup lang="ts">
import UIcon from "@nuxt/ui/components/Icon.vue";
import ResourceState from "../components/ResourceState.vue";
import { useSource } from "../data/source";
import { longTime, messages } from "../messages";
import { useResource } from "../resource";

// The shell passes the account to every view. This one does not show it.
defineOptions({ inheritAttrs: false });
const source = useSource();
const text = messages.operations;
const { data, failure, loading, reload } = useResource(() => source.operations());
</script>

<template>
  <div class="ao-heading">
    <h1 class="type-page" tabindex="-1">{{ messages.views.operations }}</h1>
    <p class="ao-muted type-row">{{ text.intro }}</p>
  </div>
  <section class="ao-panel">
    <ResourceState :failure="failure" :loading="loading" :ready="!!data" @retry="reload">
      <div v-if="data" class="ao-stack">
        <h2 class="type-section">{{ text.errors }}</h2>
        <p v-if="!data.errors.length" class="ao-muted type-row">{{ text.noErrors }}</p>
        <ul v-else class="ao-stack log">
          <li
            v-for="error in data.errors"
            :key="error.id"
            class="ao-notice type-row"
            data-tone="error"
          >
            <p class="ao-line type-label">
              <UIcon name="i-lucide-triangle-alert" class="ao-icon" />
              {{ text[error.kind] }}
              <time :datetime="error.at">{{ longTime(error.at) }}</time>
            </p>
            <p>{{ error.cause }} {{ error.recovery }}</p>
          </li>
        </ul>
        <h2 class="type-section ao-divider">{{ text.held }}</h2>
        <p v-if="!data.held.length" class="ao-muted type-row">{{ text.noHeld }}</p>
        <template v-else>
          <p class="ao-muted type-row">{{ text.heldIntro }}</p>
          <ul class="ao-stack log">
            <li
              v-for="mail in data.held"
              :key="mail.id"
              class="ao-notice type-row"
              data-tone="hold"
            >
              <p class="ao-line type-label">
                {{ text.hold }}
                <time :datetime="mail.at">{{ longTime(mail.at) }}</time>
                <code class="type-id" translate="no">{{ mail.reason }}</code>
              </p>
              <p>{{ text.reasons[mail.reason] }}</p>
            </li>
          </ul>
        </template>
      </div>
    </ResourceState>
  </section>
</template>
