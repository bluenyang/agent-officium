<script setup lang="ts">
import type { TaskStatus } from "../data/source";

/** Done is neutral because it also covers failure and cancellation. */
defineProps<{ status: TaskStatus }>();
</script>

<template>
  <span class="ao-badge type-meta" lang="en" :data-state="status.toLowerCase()">{{ status }}</span>
</template>
