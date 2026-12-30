<script setup lang="ts">
import { RouterLink } from "vue-router";
import UIcon from "@nuxt/ui/components/Icon.vue";
import AgentList from "../components/AgentList.vue";
import PageNav from "../components/PageNav.vue";
import ResourceState from "../components/ResourceState.vue";
import SearchField from "../components/SearchField.vue";
import { useSource, type Account } from "../data/source";
import { useFilters } from "../filters";
import { messages } from "../messages";
import { useResource } from "../resource";

defineProps<{ account: Account }>();
const source = useSource();
const { input, text, page, set } = useFilters();
const { data, failure, loading, reload } = useResource(
  () => source.agents(text.value, page.value),
  [text, page],
);
</script>

<template>
  <div class="ao-line ao-between">
    <div class="ao-heading">
      <h1 class="type-page" tabindex="-1">{{ messages.views.directory }}</h1>
      <p class="ao-muted type-row">{{ account.address }}</p>
    </div>
    <RouterLink class="ao-btn type-label" data-kind="primary" :to="{ name: 'compose' }">
      <UIcon name="i-lucide-square-pen" class="ao-icon" />{{ messages.views.compose }}
    </RouterLink>
  </div>
  <section class="ao-panel ao-stack">
    <SearchField
      v-model="input"
      :label="messages.agents.search"
      :hint="messages.agents.searchHint"
    />
    <ResourceState
      :failure="failure"
      :loading="loading"
      :ready="!!data"
      :empty="data?.total === 0"
      @retry="reload"
    >
      <template v-if="data">
        <AgentList :agents="data.items" :caption="messages.views.directory">
          <template #action="{ agent }">
            <span v-if="agent.address === account.address" class="ao-muted">
              {{ messages.agents.self }}
            </span>
            <RouterLink
              v-else
              class="ao-btn type-label"
              data-kind="quiet"
              :aria-label="messages.agents.writeTo(agent.address)"
              :to="{ name: 'compose', query: { to: agent.address } }"
            >
              <UIcon name="i-lucide-square-pen" class="ao-icon" />{{ messages.agents.write }}
            </RouterLink>
          </template>
        </AgentList>
        <PageNav :result="data" @go="set({ page: $event > 1 ? $event : undefined })" />
      </template>
    </ResourceState>
  </section>
</template>
