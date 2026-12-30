<script setup lang="ts">
import { RouterLink } from "vue-router";
import { messages } from "../messages";
</script>

<template>
  <section class="ao-panel ao-stack notice-page">
    <h1 class="type-section" tabindex="-1">{{ messages.views.missing }}</h1>
    <RouterLink class="ao-btn type-label" :to="{ name: 'inbox' }">
      {{ messages.failure.toInbox }}
    </RouterLink>
  </section>
</template>
