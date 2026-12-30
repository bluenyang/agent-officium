<script setup lang="ts">
import { ref, useTemplateRef, watch } from "vue";
import AppButton from "./AppButton.vue";
import { messages } from "../messages";

const { id } = defineProps<{ id: string }>();
const code = useTemplateRef("code");
const result = ref("");

watch(
  () => id,
  () => {
    result.value = "";
  },
);

async function copy() {
  try {
    // The clipboard is unavailable on plain HTTP addresses other than localhost.
    await navigator.clipboard.writeText(id);
    result.value = messages.copied;
  } catch {
    if (code.value) getSelection()?.selectAllChildren(code.value);
    result.value = messages.copyManually;
  }
}
</script>

<template>
  <div class="ao-line ao-id-line">
    <code ref="code" class="type-id ao-task-id" translate="no">{{ id }}</code>
    <AppButton kind="quiet" icon="i-lucide-copy" @click="copy">{{ messages.copyId }}</AppButton>
    <span role="status" class="ao-muted type-meta">{{ result }}</span>
  </div>
</template>
