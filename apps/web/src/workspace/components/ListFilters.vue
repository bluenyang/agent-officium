<script setup lang="ts">
import AppButton from "./AppButton.vue";
import SearchField from "./SearchField.vue";
import SelectField from "./SelectField.vue";
import { taskStatuses } from "../data/source";
import type { useFilters } from "../filters";
import { messages } from "../messages";

const { filters } = defineProps<{
  filters: ReturnType<typeof useFilters>;
  label: string;
  hint: string;
  unread?: boolean;
}>();
const { input, status, unread: unreadOnly } = filters;

const options = [
  { value: "", label: messages.allStatuses },
  ...taskStatuses.map((value) => ({ value, label: value, lang: "en" })),
];
const setUnread = (event: Event) =>
  filters.set({ unread: (event.target as HTMLInputElement).checked ? "1" : undefined });
</script>

<template>
  <div class="ao-tools" role="search" :data-unread="unread || undefined">
    <SearchField v-model="input" :label="label" :hint="hint" />
    <SelectField
      :model-value="status ?? ''"
      :label="messages.taskStatus"
      :options="options"
      @update:model-value="filters.set({ status: $event || undefined })"
    />
    <label v-if="unread" class="ao-check type-label">
      <input type="checkbox" :checked="unreadOnly" @change="setUnread" />{{
        messages.mail.unreadOnly
      }}
    </label>
    <AppButton icon="i-lucide-rotate-ccw" @click="filters.clear">{{ messages.clear }}</AppButton>
  </div>
</template>
