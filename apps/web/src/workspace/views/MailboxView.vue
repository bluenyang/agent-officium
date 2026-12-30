<script setup lang="ts">
import { computed, nextTick } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import UIcon from "@nuxt/ui/components/Icon.vue";
import ListFilters from "../components/ListFilters.vue";
import MailItem from "../components/MailItem.vue";
import PageNav from "../components/PageNav.vue";
import ResourceState from "../components/ResourceState.vue";
import { useSource, type Account, type Mailbox } from "../data/source";
import { useFilters } from "../filters";
import { messages } from "../messages";
import { useResource } from "../resource";
import { focusHeading } from "../router";

const { box } = defineProps<{ account: Account; box: Mailbox }>();
const source = useSource();
const route = useRoute();
const router = useRouter();
const filters = useFilters();
const { text, status, unread, page } = filters;

const { data, failure, loading, reload } = useResource(
  () =>
    source.mailbox(box, {
      text: text.value,
      status: status.value,
      unread: box === "inbox" && unread.value,
      page: page.value,
    }),
  [text, status, unread, page],
);
const { data: unreadCount, reload: reloadCount } = useResource(() => source.unreadCount());

const openId = computed(() => String(route.params.messageId ?? ""));
// A direct link can name a mail outside the current page. Show it above the list.
const outside = computed(
  () =>
    !!openId.value && !!data.value && !data.value.items.some((mail) => mail.id === openId.value),
);

function toggle(id: string) {
  const messageId = id === openId.value ? undefined : id;
  return router.push({ name: route.name, params: { messageId }, query: route.query });
}
async function markedRead() {
  await Promise.all([reload(), reloadCount()]);
  await nextTick();
  // The unread filter can remove the mail together with the focused button.
  if (document.activeElement === document.body) focusHeading();
}
</script>

<template>
  <div class="ao-line ao-between">
    <div class="ao-heading">
      <div class="ao-line">
        <h1 class="type-page" tabindex="-1">{{ messages.views[box] }}</h1>
        <span v-if="box === 'inbox' && unreadCount" class="ao-link type-label">
          {{ messages.mail.unreadCount(unreadCount) }}
        </span>
      </div>
      <p class="ao-muted type-row">{{ account.address }}</p>
    </div>
    <RouterLink class="ao-btn type-label" data-kind="primary" :to="{ name: 'compose' }">
      <UIcon name="i-lucide-square-pen" class="ao-icon" />{{ messages.views.compose }}
    </RouterLink>
  </div>
  <section class="ao-panel sheet" :aria-label="messages.views[box]">
    <ListFilters
      :filters="filters"
      :label="messages.mail.search"
      :hint="messages.mail.searchHint"
      :unread="box === 'inbox'"
    />
    <section v-if="outside" :aria-label="messages.mail.selected">
      <p class="columns type-meta">{{ messages.mail.selected }}</p>
      <MailItem :id="openId" :box="box" open @toggle="toggle(openId)" @marked="markedRead" />
    </section>
    <ResourceState
      :failure="failure"
      :loading="loading"
      :ready="!!data"
      :empty="data?.total === 0"
      @retry="reload"
    >
      <template v-if="data">
        <div class="columns row-grid type-meta" aria-hidden="true">
          <span>{{ box === "sent" ? messages.mail.to : messages.mail.from }}</span>
          <span>{{ messages.mail.title }}</span>
          <span>{{ messages.taskStatus }}</span>
          <span>{{ box === "sent" ? messages.mail.sentAt : messages.mail.receivedAt }}</span>
        </div>
        <ul class="ao-results">
          <li v-for="mail in data.items" :key="mail.id">
            <MailItem
              :id="mail.id"
              :summary="mail"
              :box="box"
              :open="mail.id === openId"
              @toggle="toggle(mail.id)"
              @marked="markedRead"
            />
          </li>
        </ul>
        <PageNav :result="data" @go="filters.set({ page: $event > 1 ? $event : undefined })" />
      </template>
    </ResourceState>
  </section>
</template>
