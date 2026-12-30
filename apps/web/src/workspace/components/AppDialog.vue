<script setup lang="ts">
import UModal from "@nuxt/ui/components/Modal.vue";

/** Focus starts on the first control and returns to the one that opened the dialog. */
const open = defineModel<boolean>("open", { required: true });
defineProps<{ title: string; description?: string; busy?: boolean }>();

// Nuxt UI variants outrank the shared configuration, so the dialog is styled here.
const ui = {
  overlay: "bg-scrim",
  content:
    "flex max-h-[90dvh] w-[min(var(--dialog),90%)] max-w-none flex-col gap-(--space-block) divide-y-0 overflow-auto rounded-panel border border-border-control bg-surface p-(--space-section) text-foreground shadow-none ring-0",
  header: "min-h-0 p-0 sm:px-0",
  title: "text-section font-bold text-foreground",
  description: "mt-(--space-inline) text-row text-muted",
  body: "p-0 sm:p-0",
  footer: "flex-wrap justify-end gap-(--space-inline) p-0 sm:px-0",
};
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="description"
    :close="false"
    :dismissible="!busy"
    :transition="false"
    :ui="ui"
  >
    <template v-if="$slots.default" #body><slot /></template>
    <template v-if="$slots.actions" #footer><slot name="actions" /></template>
  </UModal>
</template>
