<script setup lang="ts">
import UIcon from "@nuxt/ui/components/Icon.vue";

/** A native select keeps the platform keyboard and touch behavior. */
const value = defineModel<string>({ required: true });
defineProps<{ label: string; options: { value: string; label: string; lang?: string }[] }>();
</script>

<template>
  <label class="ao-field">
    <span class="type-label">{{ label }}</span>
    <span class="select">
      <select v-model="value" class="ao-input type-body">
        <option v-for="item in options" :key="item.value" :value="item.value" :lang="item.lang">
          {{ item.label }}
        </option>
      </select>
      <UIcon name="i-lucide-chevron-down" class="ao-icon" />
    </span>
  </label>
</template>
