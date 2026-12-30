<script setup lang="ts">
import { computed } from "vue";
import UIcon from "@nuxt/ui/components/Icon.vue";
import AppButton from "./AppButton.vue";
import type { Page } from "../data/source";
import { messages } from "../messages";

const { result } = defineProps<{ result: Page<unknown> }>();
const emit = defineEmits<{ go: [page: number] }>();

const start = computed(() => (result.page - 1) * result.pageSize + 1);
const end = computed(() => Math.min(result.page * result.pageSize, result.total));
</script>

<template>
  <nav :aria-label="messages.pages" class="ao-pagination ao-line">
    <span class="ao-muted type-row" role="status" aria-atomic="true">
      {{ messages.range(result.total, start, end) }}
    </span>
    <div v-if="result.total > result.pageSize" class="ao-line">
      <!-- The buttons keep their focus at the first and last page. -->
      <AppButton
        icon="i-lucide-chevron-left"
        :unavailable="result.page === 1"
        @click="emit('go', result.page - 1)"
      >
        {{ messages.previous }}
      </AppButton>
      <AppButton :unavailable="end === result.total" @click="emit('go', result.page + 1)">
        {{ messages.next }}<UIcon name="i-lucide-chevron-right" class="ao-icon" />
      </AppButton>
    </div>
  </nav>
</template>
