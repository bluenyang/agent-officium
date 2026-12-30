<script setup lang="ts">
import UIcon from "@nuxt/ui/components/Icon.vue";
import type { Mail } from "../data/source";
import { fileSize, longTime, messages } from "../messages";

/** Mail is untrusted. Every value is rendered as text and never as HTML. */
defineProps<{ mail: Mail; heading?: "h2" | "h3" }>();
</script>

<template>
  <article class="ao-stack mail-content">
    <component :is="heading ?? 'h2'" class="type-subject">{{ mail.originalSubject }}</component>
    <dl class="envelope type-row">
      <dt>{{ messages.mail.from }}</dt>
      <dd>{{ mail.from }}</dd>
      <dt>{{ messages.mail.to }}</dt>
      <dd>{{ mail.to.join(", ") }}</dd>
      <template v-if="mail.cc.length">
        <dt>{{ messages.mail.cc }}</dt>
        <dd>{{ mail.cc.join(", ") }}</dd>
      </template>
      <dt>{{ messages.task.serverTime }}</dt>
      <dd>
        <time :datetime="mail.at">{{ longTime(mail.at) }}</time>
      </dd>
    </dl>
    <div class="ao-divider ao-stack">
      <p class="mail-text">{{ mail.body }}</p>
      <code v-if="mail.declaration" class="type-id declaration" translate="no"
        >(Status: {{ mail.declaration }})</code
      >
    </div>
    <ul v-if="mail.attachments.length" class="attachments type-row">
      <li v-for="file in mail.attachments" :key="file.name" class="ao-file">
        <UIcon name="i-lucide-paperclip" class="ao-icon" />
        <span>{{ file.name }}</span>
        <span class="ao-muted type-meta">{{ fileSize(file.size) }}</span>
        <span class="ao-muted type-meta">{{ messages.mail.attachmentLater }}</span>
      </li>
    </ul>
    <details v-if="mail.quoted" class="quoted">
      <summary class="ao-btn type-label" data-kind="quiet">
        <UIcon name="i-lucide-chevron-down" class="ao-icon" />{{ messages.mail.quoted }}
      </summary>
      <blockquote class="ao-quote type-row">
        <p>{{ mail.quoted.from }}</p>
        <p class="mail-text">{{ mail.quoted.body }}</p>
      </blockquote>
    </details>
  </article>
</template>
