<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, RouterView, useRoute } from "vue-router";
import UIcon from "@nuxt/ui/components/Icon.vue";
import AppButton from "./components/AppButton.vue";
import GuideDialog from "./components/GuideDialog.vue";
import ResourceState from "./components/ResourceState.vue";
import { useSource } from "./data/source";
import { messages } from "./messages";
import { useResource } from "./resource";

const route = useRoute();
const source = useSource();
const { data: account, failure, loading, reload } = useResource(() => source.account());

const mailTabs = [
  { view: "inbox", icon: "i-lucide-inbox" },
  { view: "sent", icon: "i-lucide-send" },
  { view: "directory", icon: "i-lucide-contact-round" },
] as const;
const adminTabs = [
  { view: "tasks", icon: "i-lucide-rotate-ccw-clock" },
  { view: "accounts", icon: "i-lucide-users-round" },
  { view: "operations", icon: "i-lucide-activity" },
] as const;

const operator = computed(() => account.value?.operator === true);
const admin = computed(() => route.meta.area === "admin" && operator.value);
const tabs = computed(() => (admin.value ? adminTabs : mailTabs));
const isCurrent = (view: string) =>
  route.name === view || (route.name === "task" && view === "tasks");

const dark = ref(document.documentElement.classList.contains("dark"));
function switchTheme() {
  dark.value = !dark.value;
  const theme = dark.value ? "dark" : "light";
  document.documentElement.classList.toggle("dark", dark.value);
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("officium-theme", theme);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
}

const guideOpen = ref(false);
</script>

<template>
  <div class="workspace">
    <a href="#main" class="ao-btn ao-skip type-label">{{ messages.skip }}</a>
    <header class="ao-bar">
      <div class="ao-header">
        <span class="ao-brand type-wordmark" lang="en">
          <span class="ao-mark" aria-hidden="true"></span>Agent Officium
        </span>
        <nav class="ao-tabs" :aria-label="admin ? messages.operator : messages.webmail">
          <RouterLink
            v-for="tab in tabs"
            :key="tab.view"
            :to="{ name: tab.view }"
            class="ao-tab type-label"
            :aria-current="isCurrent(tab.view) ? 'page' : undefined"
          >
            <UIcon :name="tab.icon" class="ao-icon" />{{ messages.views[tab.view] }}
          </RouterLink>
        </nav>
        <div class="ao-line tools">
          <AppButton
            kind="quiet"
            :icon="dark ? 'i-lucide-sun' : 'i-lucide-moon'"
            @click="switchTheme"
          >
            {{ dark ? messages.light : messages.dark }}
          </AppButton>
          <RouterLink
            v-if="operator"
            class="ao-btn type-label"
            :data-kind="admin ? 'primary' : 'quiet'"
            :to="{ name: admin ? 'inbox' : 'tasks' }"
          >
            <UIcon :name="admin ? 'i-lucide-mail' : 'i-lucide-shield-check'" class="ao-icon" />
            {{ admin ? messages.webmail : messages.operator }}
          </RouterLink>
        </div>
      </div>
    </header>
    <main id="main" class="ao-page ao-stack" tabindex="-1">
      <template v-if="account">
        <section
          v-if="route.meta.area === 'admin' && !operator"
          class="ao-panel ao-stack notice-page"
        >
          <h1 class="type-section" tabindex="-1">{{ messages.failure.denied }}</h1>
          <p>{{ messages.failure.deniedHint }}</p>
          <RouterLink class="ao-btn type-label" :to="{ name: 'inbox' }">
            {{ messages.failure.toInbox }}
          </RouterLink>
        </section>
        <!-- Both mailboxes use one component. The key keeps their state apart. -->
        <RouterView v-else :key="String(route.name)" :account="account" />
      </template>
      <ResourceState v-else :failure="failure" :loading="loading" @retry="reload" />
      <footer class="ao-line ao-between footer type-meta">
        <span>{{ source.notice }}</span>
        <AppButton kind="quiet" icon="i-lucide-book-open" @click="guideOpen = true">
          {{ messages.guide }}
        </AppButton>
      </footer>
    </main>
    <GuideDialog v-model:open="guideOpen" />
  </div>
</template>
