<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import UIcon from "@nuxt/ui/components/Icon.vue";
import AppButton from "../components/AppButton.vue";
import MailContent from "../components/MailContent.vue";
import ResourceState from "../components/ResourceState.vue";
import SenderMark from "../components/SenderMark.vue";
import StatusBadge from "../components/StatusBadge.vue";
import TaskIdLine from "../components/TaskIdLine.vue";
import { useSource } from "../data/source";
import { longTime, messages, shortTime } from "../messages";
import { useResource } from "../resource";

// The shell passes the account to every view. This one does not show it.
defineOptions({ inheritAttrs: false });
const source = useSource();
const route = useRoute();
const router = useRouter();
const text = messages.task;
const taskId = computed(() => String(route.params.taskId ?? ""));
const {
  data: task,
  failure,
  loading,
  reload,
} = useResource(
  // The route already belongs to the next screen while this one is leaving.
  async () => (taskId.value ? source.task(taskId.value) : undefined),
  [taskId],
);

const selected = computed(
  () =>
    task.value?.events.find((event) => event.mail.id === route.query.mail) ?? task.value?.events[0],
);
const position = computed(() => task.value?.events.findIndex((e) => e === selected.value) ?? 0);

const evidence = useTemplateRef("evidence");
const history = useTemplateRef("history");
const stacked = () => matchMedia("(max-width: 760px)").matches;

async function select(mail: string) {
  await router.replace({ query: { ...route.query, mail } });
  if (!stacked()) return;
  await nextTick();
  evidence.value?.focus({ preventScroll: true });
  evidence.value?.scrollIntoView({ block: "start" });
}
function toHistory() {
  history.value?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
}
</script>

<template>
  <div class="ao-line ao-between">
    <RouterLink class="ao-btn type-label" data-kind="quiet" :to="{ name: 'tasks' }">
      <UIcon name="i-lucide-chevron-left" class="ao-icon" />{{ text.list }}
    </RouterLink>
    <span v-if="task" class="ao-muted type-meta">
      {{ text.updated }}
      <time :datetime="task.updatedAt">{{ longTime(task.updatedAt) }}</time>
    </span>
  </div>
  <div class="ao-heading">
    <div class="ao-line ao-between">
      <h1 class="type-page" tabindex="-1">{{ task?.subject ?? messages.views.task }}</h1>
      <span v-if="task" class="ao-line type-row ao-muted">
        {{ text.overall }} <StatusBadge :status="task.status" />
      </span>
    </div>
    <TaskIdLine v-if="task" :id="task.id" />
  </div>
  <div class="ao-panel sheet">
    <ResourceState :failure="failure" :loading="loading" :ready="!!task" @retry="reload">
      <template v-if="task && selected">
        <section class="requests" :aria-label="text.requests">
          <h2 class="type-label ao-muted">{{ text.requests }}</h2>
          <ul>
            <li v-for="request in task.requests" :key="request.id" class="ao-line type-row">
              <SenderMark :address="request.assignee" />
              <span>
                <span class="type-label">{{ request.assignee }}</span>
                <span class="ao-muted type-meta">
                  {{ text.openedBy }} {{ request.requester }},
                  <time :datetime="request.openedAt">{{ shortTime(request.openedAt) }}</time>
                </span>
              </span>
              <StatusBadge :status="request.status" />
            </li>
          </ul>
        </section>
        <div class="panes">
          <section class="history" :aria-label="text.history">
            <div class="pane-head">
              <h2 class="type-subject">
                {{ text.history }}
                <span class="ao-muted type-row">{{ text.count(task.events.length) }}</span>
              </h2>
              <span class="ao-muted type-meta">{{ text.serverTime }}</span>
            </div>
            <ol ref="history" class="events">
              <li v-for="event in task.events" :key="event.mail.id">
                <button
                  type="button"
                  class="event"
                  :aria-pressed="event === selected"
                  aria-controls="evidence"
                  @click="select(event.mail.id)"
                >
                  <span class="event-icon">
                    <UIcon
                      :name="event.mail.quoted ? 'i-lucide-reply' : 'i-lucide-mail'"
                      class="ao-icon"
                    />
                  </span>
                  <span class="event-text">
                    <span class="ao-line ao-between">
                      <span class="type-subject event-kind">{{ text.kinds[event.kind] }}</span>
                      <time class="type-meta" :datetime="event.mail.at">{{
                        shortTime(event.mail.at)
                      }}</time>
                    </span>
                    <span class="ao-muted type-row">{{ event.mail.from }}</span>
                    <span
                      v-for="change in event.changes"
                      :key="change.assignee"
                      class="ao-line type-meta ao-muted"
                    >
                      <span>{{ change.assignee }}</span>
                      <template v-if="change.before">
                        <span lang="en">{{ change.before }}</span>
                        <UIcon name="i-lucide-arrow-right" class="ao-icon" />
                      </template>
                      <StatusBadge :status="change.after" />
                    </span>
                    <span v-if="!event.changes.length" class="ao-muted type-meta">
                      {{ text.unchanged }}
                    </span>
                    <span class="ao-link type-meta">{{ text.view }}</span>
                  </span>
                </button>
              </li>
            </ol>
          </section>
          <section
            id="evidence"
            ref="evidence"
            class="evidence"
            tabindex="-1"
            :aria-label="text.original"
          >
            <div class="pane-head">
              <h2 class="type-subject">{{ text.original }}</h2>
              <span class="ao-muted type-meta" role="status">
                {{ position + 1 }} / {{ task.events.length }}
              </span>
            </div>
            <div class="evidence-body ao-stack">
              <MailContent :key="selected.mail.id" :mail="selected.mail" heading="h3" />
              <div class="to-history">
                <AppButton kind="quiet" icon="i-lucide-chevron-left" @click="toHistory">
                  {{ text.toHistory }}
                </AppButton>
              </div>
            </div>
          </section>
        </div>
      </template>
    </ResourceState>
  </div>
</template>
