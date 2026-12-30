<script setup lang="ts">
import UInput from "@nuxt/ui/components/Input.vue";
import UTextarea from "@nuxt/ui/components/Textarea.vue";

/** Text input of the design system. Other attributes reach the native control. */
const text = defineModel<string>({ required: true });
defineProps<{ multiline?: boolean; base?: string }>();

// Nuxt UI variants outrank the shared configuration, so the input is styled here.
const field =
  "ao-input min-h-target rounded-control border border-border-control bg-surface px-(--space-field) text-body md:text-body text-foreground ring-0 placeholder:text-muted aria-invalid:border-error";
</script>

<template>
  <UTextarea v-if="multiline" v-model="text" :ui="{ root: 'w-full', base: [field, base] }" />
  <UInput v-else v-model="text" :ui="{ root: 'w-full', base: [field, base] }" />
</template>
