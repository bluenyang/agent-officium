<script setup lang="ts">
import UIcon from "@nuxt/ui/components/Icon.vue";
import type { TransportState } from "../data/source";
import { messages } from "../messages";

defineProps<{ state: TransportState }>();
const icons: Record<TransportState, string> = {
  queued: "i-lucide-clock-3",
  submitted: "i-lucide-send",
  retrying: "i-lucide-refresh-cw",
  failed: "i-lucide-triangle-alert",
};
</script>

<template>
  <span class="ao-transport type-meta" :data-status="state">
    <UIcon :name="icons[state]" class="ao-icon" />{{ messages.transport[state] }}
  </span>
</template>
