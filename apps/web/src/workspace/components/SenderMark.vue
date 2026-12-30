<script setup lang="ts">
defineProps<{ address: string }>();
</script>

<template>
  <span class="ao-identity sender-mark type-label" aria-hidden="true">{{
    address.charAt(0).toUpperCase()
  }}</span>
</template>
