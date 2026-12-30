<script setup lang="ts">
import UIcon from "@nuxt/ui/components/Icon.vue";
import AppInput from "./AppInput.vue";

const text = defineModel<string>({ required: true });
defineProps<{ label: string; hint: string }>();
</script>

<template>
  <label class="ao-field">
    <span class="type-label">{{ label }}</span>
    <span class="ao-query">
      <AppInput
        v-model="text"
        type="search"
        :placeholder="hint"
        autocomplete="off"
        base="ps-(--target)"
      />
      <UIcon name="i-lucide-search" class="ao-icon" />
    </span>
  </label>
</template>
