<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from "vue";
import AppButton from "./AppButton.vue";
import type { Failure } from "../data/source";
import { messages } from "../messages";
import { focusHeading } from "../router";

/** Loading, failure and empty states. The slot shows the data once `ready` is set. */
const props = defineProps<{
  failure?: Failure;
  loading: boolean;
  ready?: boolean;
  empty?: boolean;
}>();
const emit = defineEmits<{ retry: [] }>();
const block = useTemplateRef("block");

// The retry button disappears after a successful retry. Do not lose the keyboard position.
watch(
  () => props.failure,
  async (failure) => {
    if (failure || !block.value?.contains(document.activeElement)) return;
    await nextTick();
    focusHeading();
  },
  { flush: "pre" },
);
</script>

<template>
  <div v-if="failure" ref="block" class="state ao-stack">
    <p role="alert" class="ao-error">
      {{ failure === "denied" ? messages.failure.denied : messages.failure[failure] }}
    </p>
    <p v-if="failure === 'denied'" class="ao-muted type-row">{{ messages.failure.deniedHint }}</p>
    <AppButton
      v-if="failure === 'unavailable'"
      icon="i-lucide-rotate-ccw"
      :busy="loading"
      @click="emit('retry')"
    >
      {{ messages.retry }}
    </AppButton>
  </div>
  <p v-else-if="!ready" role="status" class="state ao-muted type-row">{{ messages.loading }}</p>
  <div v-else-if="empty" class="state ao-stack" role="status">
    <slot name="empty">
      <p class="type-section">{{ messages.empty }}</p>
      <p class="ao-muted type-row">{{ messages.emptyHint }}</p>
    </slot>
  </div>
  <div v-else :aria-busy="loading"><slot /></div>
</template>
