<script setup lang="ts">
import { computed } from "vue";
import UButton from "@nuxt/ui/components/Button.vue";
import UIcon from "@nuxt/ui/components/Icon.vue";

const {
  kind = "outline",
  type = "button",
  busy = false,
  unavailable = false,
} = defineProps<{
  kind?: "primary" | "outline" | "quiet" | "danger";
  type?: "button" | "submit";
  icon?: string;
  /** Blocks repeated activation while the control keeps its focus. */
  busy?: boolean;
  unavailable?: boolean;
}>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();

// Nuxt UI utilities outrank the component layer, so every state is set here once.
// That includes `aria-disabled`, which Nuxt UI paints with the primary color.
const styles = {
  primary:
    "border-primary bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-hover aria-disabled:bg-primary-hover",
  outline:
    "border-border-control bg-surface text-foreground hover:bg-selection hover:text-accent active:bg-selection aria-disabled:bg-surface",
  quiet:
    "border-transparent bg-transparent text-foreground hover:bg-selection hover:text-accent active:bg-selection aria-disabled:bg-transparent",
  danger:
    "border-error bg-surface text-error hover:bg-error-bg active:bg-error-bg aria-disabled:bg-surface",
} as const;
const disabled = computed(() => busy || unavailable);

function click(event: MouseEvent) {
  if (disabled.value) event.preventDefault();
  else emit("click", event);
}
</script>

<template>
  <UButton
    :type="type"
    :data-kind="kind"
    :aria-disabled="disabled || undefined"
    :aria-busy="busy || undefined"
    class="text-label"
    :class="[
      styles[kind],
      kind === 'quiet' ? 'px-(--space-inline)' : 'px-(--space-block)',
      'aria-disabled:opacity-100',
      unavailable &&
        'border-border bg-subtle text-muted hover:bg-subtle hover:text-muted active:bg-subtle aria-disabled:bg-subtle',
    ]"
    @click="click"
  >
    <UIcon v-if="icon" :name="icon" class="ao-icon" />
    <slot />
  </UButton>
</template>
