<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import UIcon from "@nuxt/ui/components/Icon.vue";
import AppButton from "./AppButton.vue";
import MailContent from "./MailContent.vue";
import ResourceState from "./ResourceState.vue";
import SenderMark from "./SenderMark.vue";
import StatusBadge from "./StatusBadge.vue";
import TaskIdLine from "./TaskIdLine.vue";
import TransportLabel from "./TransportLabel.vue";
import { useSource, type Mailbox, type MailSummary } from "../data/source";
import { messages, shortTime } from "../messages";
import { useResource } from "../resource";

const props = defineProps<{ id: string; box: Mailbox; summary?: MailSummary; open?: boolean }>();
const emit = defineEmits<{ toggle: []; marked: [] }>();
const source = useSource();

const { data, failure, loading, reload } = useResource(
  async () => (props.open ? source.mail(props.box, props.id) : undefined),
  [() => props.id, () => props.open],
);
const row = computed(() => props.summary ?? data.value);
const person = computed(() => (props.box === "sent" ? row.value?.to[0] : row.value?.from) ?? "");
const others = computed(() => (props.box === "sent" ? (row.value?.to.length ?? 1) - 1 : 0));

const marking = ref(false);
const markFailed = ref(false);
async function mark(read: boolean) {
  marking.value = true;
  markFailed.value = false;
  try {
    await source.setRead(props.id, read);
    await reload();
    emit("marked");
  } catch {
    markFailed.value = true;
  }
  marking.value = false;
}
</script>

<template>
  <details :open="open">
    <!-- The address decides which mail is open. -->
    <summary
      class="ao-mail row-grid type-row"
      :data-unread="row && !row.read && box === 'inbox' ? '' : undefined"
      @click.prevent="emit('toggle')"
    >
      <template v-if="row">
        <span class="ao-sender">
          <SenderMark :address="person" />
          <span class="type-label"
            >{{ person }}<template v-if="others > 0">{{ messages.mail.others(others) }}</template>
          </span>
          <TransportLabel v-if="row.transport" :state="row.transport" />
          <span v-else class="ao-read ao-muted type-meta">
            {{ row.read ? messages.mail.read : messages.mail.unread }}
          </span>
        </span>
        <span class="ao-subject">
          <span class="ao-title"
            >{{ row.subject
            }}<template v-if="row.attachments.length">
              <UIcon name="i-lucide-paperclip" class="ao-icon clip" />
              <span class="sr-only">{{ messages.mail.hasAttachment }}</span>
            </template>
          </span>
          <span class="ao-muted">{{ row.excerpt }}</span>
        </span>
        <StatusBadge v-if="row.status" :status="row.status" />
        <span v-else class="ao-muted type-meta plain">
          {{ row.taskId ? messages.mail.copied : messages.mail.general }}
        </span>
        <span class="ao-mail-end ao-muted">
          <time :datetime="row.at">{{ shortTime(row.at) }}</time>
          <UIcon name="i-lucide-chevron-down" class="ao-icon" />
        </span>
      </template>
      <span v-else>{{ messages.mail.selected }}</span>
    </summary>
    <div v-if="open" class="letter">
      <ResourceState :failure="failure" :loading="loading" :ready="!!data" @retry="reload">
        <div v-if="data" class="ao-stack">
          <MailContent :mail="data" />
          <TaskIdLine v-if="data.taskId" :id="data.taskId" />
          <div v-if="box === 'inbox'" class="ao-line ao-divider">
            <RouterLink
              class="ao-btn type-label"
              :to="{ name: 'compose', query: { reply: data.id } }"
            >
              <UIcon name="i-lucide-reply" class="ao-icon" />{{ messages.views.reply }}
            </RouterLink>
            <AppButton kind="quiet" icon="i-lucide-mail" :busy="marking" @click="mark(!data.read)">
              {{ data.read ? messages.mail.markUnread : messages.mail.markRead }}
            </AppButton>
            <span v-if="markFailed" role="alert" class="ao-error type-row">
              {{ messages.failure.action }}
            </span>
          </div>
        </div>
      </ResourceState>
    </div>
  </details>
</template>
