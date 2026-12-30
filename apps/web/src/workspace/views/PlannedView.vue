<script setup lang="ts">
import { useRoute } from "vue-router";
import { messages } from "../messages";

/** Holds the address and title of a screen until its own view replaces it. */
defineOptions({ inheritAttrs: false });
const { view } = useRoute().meta;
</script>

<template>
  <h1 class="type-page" tabindex="-1">{{ messages.views[view] }}</h1>
</template>
