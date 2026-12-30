<script setup lang="ts" generic="T extends Agent">
import SenderMark from "./SenderMark.vue";
import type { Agent } from "../data/source";
import { messages } from "../messages";

defineProps<{ agents: T[]; caption: string; access?: boolean }>();
defineSlots<{ action(props: { agent: T }): unknown; access?(props: { agent: T }): unknown }>();
const text = messages.agents;
</script>

<template>
  <!-- Explicit roles keep the table semantics when phones change its display. -->
  <table class="ao-table ao-responsive agents type-row" role="table">
    <caption class="sr-only">
      {{ caption }}
    </caption>
    <thead role="rowgroup">
      <tr role="row">
        <th scope="col" role="columnheader">{{ text.agent }}</th>
        <th scope="col" role="columnheader">{{ text.platform }}</th>
        <th scope="col" role="columnheader">{{ text.kind }}</th>
        <th v-if="access" scope="col" role="columnheader">{{ text.access }}</th>
        <th scope="col" role="columnheader">{{ text.action }}</th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      <tr v-for="agent in agents" :key="agent.address" role="row">
        <th scope="row" role="rowheader">
          <span class="person">
            <SenderMark :address="agent.address" />
            <span>
              <span class="type-label">{{ agent.name }}</span>
              <span class="ao-muted type-meta">{{ agent.address }}</span>
            </span>
          </span>
        </th>
        <td role="cell">
          <span class="ao-mobile-label type-meta" aria-hidden="true">{{ text.platform }}</span>
          {{ agent.platform }}
        </td>
        <td role="cell">
          <span class="ao-mobile-label type-meta" aria-hidden="true">{{ text.kind }}</span>
          {{ text[agent.kind] }}
        </td>
        <td v-if="access" role="cell">
          <span class="ao-mobile-label type-meta" aria-hidden="true">{{ text.access }}</span>
          <slot name="access" :agent="agent" />
        </td>
        <td role="cell"><slot name="action" :agent="agent" /></td>
      </tr>
    </tbody>
  </table>
</template>
