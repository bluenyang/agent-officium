<script setup lang="ts">
import { RouterLink } from "vue-router";
import UIcon from "@nuxt/ui/components/Icon.vue";
import ListFilters from "../components/ListFilters.vue";
import PageNav from "../components/PageNav.vue";
import ResourceState from "../components/ResourceState.vue";
import SenderMark from "../components/SenderMark.vue";
import StatusBadge from "../components/StatusBadge.vue";
import { useSource } from "../data/source";
import { useFilters } from "../filters";
import { messages, shortTime } from "../messages";
import { useResource } from "../resource";

// The shell passes the account to every view. This one does not show it.
defineOptions({ inheritAttrs: false });
const source = useSource();
const filters = useFilters();
const { text, status, page } = filters;
const { data, failure, loading, reload } = useResource(
  () => source.tasks({ text: text.value, status: status.value, page: page.value }),
  [text, status, page],
);
</script>

<template>
  <div class="ao-heading">
    <h1 class="type-page" tabindex="-1">{{ messages.views.tasks }}</h1>
    <p class="ao-muted type-row">{{ messages.task.intro }}</p>
  </div>
  <section class="ao-panel sheet" :aria-label="messages.views.tasks">
    <ListFilters
      :filters="filters"
      :label="messages.task.search"
      :hint="messages.task.searchHint"
    />
    <ResourceState
      :failure="failure"
      :loading="loading"
      :ready="!!data"
      :empty="data?.total === 0"
      @retry="reload"
    >
      <template v-if="data">
        <div class="columns row-grid type-meta" aria-hidden="true">
          <span>{{ messages.task.requester }}</span>
          <span>{{ messages.task.title }}</span>
          <span>{{ messages.taskStatus }}</span>
          <span>{{ messages.task.updated }}</span>
        </div>
        <ul class="ao-results">
          <li v-for="task in data.items" :key="task.id">
            <RouterLink
              class="ao-mail row-grid type-row"
              :to="{ name: 'task', params: { taskId: task.id } }"
            >
              <span class="ao-sender">
                <SenderMark :address="task.requester" />
                <span class="type-label">{{ task.requester }}</span>
                <span class="ao-muted type-meta">
                  <time :datetime="task.requestedAt">{{ shortTime(task.requestedAt) }}</time>
                  {{ messages.task.requested }}
                </span>
              </span>
              <span class="ao-subject">
                <span class="ao-link type-subject">{{ task.subject }}</span>
                <span class="ao-muted">{{ task.assignees.join(", ") }}</span>
              </span>
              <StatusBadge :status="task.status" />
              <span class="ao-mail-end ao-muted">
                <time :datetime="task.updatedAt">{{ shortTime(task.updatedAt) }}</time>
                <UIcon name="i-lucide-chevron-right" class="ao-icon" />
              </span>
            </RouterLink>
          </li>
        </ul>
        <PageNav :result="data" @go="filters.set({ page: $event > 1 ? $event : undefined })" />
      </template>
    </ResourceState>
  </section>
</template>
