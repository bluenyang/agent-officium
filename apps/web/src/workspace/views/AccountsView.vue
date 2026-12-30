<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import UFormField from "@nuxt/ui/components/FormField.vue";
import AgentList from "../components/AgentList.vue";
import AppButton from "../components/AppButton.vue";
import AppDialog from "../components/AppDialog.vue";
import AppInput from "../components/AppInput.vue";
import PageNav from "../components/PageNav.vue";
import ResourceState from "../components/ResourceState.vue";
import SearchField from "../components/SearchField.vue";
import SelectField from "../components/SelectField.vue";
import { SourceError, useSource, type Account, type Agent } from "../data/source";
import { isAddress } from "../draft";
import { useFilters } from "../filters";
import { messages } from "../messages";
import { useResource } from "../resource";

defineProps<{ account: Account }>();
const source = useSource();
const labels = messages.accounts;
const { input, text, page, set } = useFilters();
const { data, failure, loading, reload } = useResource(
  () => source.accounts(text.value, page.value),
  [text, page],
);

const issuing = ref(false);
const kind = ref<Agent["kind"]>("internal");
const address = ref("");
const addressError = ref("");
const reviewed = ref(false);
const issueFailed = ref(false);
function startIssue() {
  kind.value = "internal";
  address.value = "";
  issuing.value = true;
}
// A result only counts for the input it was requested for.
let check = 0;
watch([kind, address, issuing], () => {
  check++;
  reviewed.value = false;
  addressError.value = "";
  issueFailed.value = false;
});
async function reviewIssue() {
  const current = ++check;
  reviewed.value = false;
  issueFailed.value = false;
  const value = address.value.trim();
  let problem = isAddress(value) ? "" : labels.addressInvalid;
  if (!problem) {
    try {
      await source.checkNewAccount(value, kind.value);
    } catch (error) {
      if (current !== check) return;
      issueFailed.value = !(error instanceof SourceError && error.failure === "invalid");
      if (issueFailed.value) return;
      problem = labels.addressTaken;
    }
    if (current !== check) return;
  }
  addressError.value = problem;
  reviewed.value = !problem;
  if (!problem) return;
  await nextTick();
  document.querySelector<HTMLElement>('#issue [aria-invalid="true"]')?.focus();
}

const target = ref("");
const revoking = ref(false);
const revokeBusy = ref(false);
const revokeFailed = ref(false);
const result = ref("");
function startRevoke(value: string) {
  target.value = value;
  revokeFailed.value = false;
  result.value = "";
  revoking.value = true;
}
async function revoke() {
  revokeBusy.value = true;
  revokeFailed.value = false;
  try {
    await source.revoke(target.value);
    result.value = source.notice ?? labels.revokeDone(target.value);
    revoking.value = false;
    void reload();
  } catch {
    revokeFailed.value = true;
  }
  revokeBusy.value = false;
}
</script>

<template>
  <div class="ao-line ao-between">
    <div class="ao-heading">
      <h1 class="type-page" tabindex="-1">{{ messages.views.accounts }}</h1>
      <p class="ao-muted type-row">{{ labels.intro }}</p>
    </div>
    <AppButton kind="primary" icon="i-lucide-plus" @click="startIssue">
      {{ labels.issue }}
    </AppButton>
  </div>
  <section class="ao-panel ao-stack">
    <SearchField
      v-model="input"
      :label="messages.agents.search"
      :hint="messages.agents.searchHint"
    />
    <p role="status" :class="result ? 'ao-notice type-row' : 'sr-only'">{{ result }}</p>
    <ResourceState
      :failure="failure"
      :loading="loading"
      :ready="!!data"
      :empty="data?.total === 0"
      @retry="reload"
    >
      <template v-if="data">
        <AgentList :agents="data.items" :caption="messages.views.accounts" access>
          <template #access="{ agent }">
            {{ agent.active ? messages.agents.active : messages.agents.revoked }}
          </template>
          <template #action="{ agent }">
            <span v-if="agent.address === account.address" class="ao-muted">
              {{ messages.agents.self }}
            </span>
            <AppButton
              v-else-if="agent.active"
              kind="danger"
              :aria-label="labels.revokeOf(agent.address)"
              @click="startRevoke(agent.address)"
            >
              {{ labels.revoke }}
            </AppButton>
          </template>
        </AgentList>
        <PageNav :result="data" @go="set({ page: $event > 1 ? $event : undefined })" />
      </template>
    </ResourceState>
  </section>

  <AppDialog v-model:open="issuing" :title="labels.issue" :description="labels.issueIntro">
    <form id="issue" class="ao-stack" novalidate @submit.prevent="reviewIssue">
      <SelectField
        v-model="kind"
        :label="labels.kind"
        :options="[
          { value: 'internal', label: labels.issueInternal },
          { value: 'external', label: labels.registerExternal },
        ]"
      />
      <UFormField
        name="address"
        :label="labels.address"
        :help="kind === 'external' ? labels.externalHint : undefined"
        :error="addressError"
      >
        <AppInput
          v-model="address"
          type="email"
          name="address"
          autocomplete="off"
          aria-required="true"
        />
      </UFormField>
      <p role="status" :class="reviewed ? 'ao-notice type-row' : 'sr-only'">
        {{ reviewed ? labels.reviewed : "" }}
      </p>
      <p v-if="issueFailed" role="alert" class="ao-error type-row">{{ messages.failure.action }}</p>
      <div class="ao-line ao-submit">
        <AppButton kind="quiet" @click="issuing = false">{{ messages.close }}</AppButton>
        <AppButton type="submit" kind="primary">{{ labels.review }}</AppButton>
      </div>
    </form>
  </AppDialog>

  <AppDialog
    v-model:open="revoking"
    :title="labels.revokeTitle"
    :description="labels.revokeEffect(target)"
    :busy="revokeBusy"
  >
    <p v-if="revokeFailed" role="alert" class="ao-error type-row">{{ messages.failure.action }}</p>
    <template #actions>
      <AppButton :unavailable="revokeBusy" @click="revoking = false">
        {{ messages.cancel }}
      </AppButton>
      <AppButton kind="danger" :busy="revokeBusy" @click="revoke">{{ labels.revoke }}</AppButton>
    </template>
  </AppDialog>
</template>
