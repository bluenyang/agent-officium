<script setup lang="ts">
import { computed, nextTick, onScopeDispose, reactive, ref, useTemplateRef, watch } from "vue";
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
  type RouteLocationNormalized,
} from "vue-router";
import UFormField from "@nuxt/ui/components/FormField.vue";
import AppButton from "../components/AppButton.vue";
import AppDialog from "../components/AppDialog.vue";
import AppInput from "../components/AppInput.vue";
import ResourceState from "../components/ResourceState.vue";
import SelectField from "../components/SelectField.vue";
import TransportLabel from "../components/TransportLabel.vue";
import { SourceError, useSource, type Account, type Submission } from "../data/source";
import {
  checkDraft,
  finishDraft,
  newSendKey,
  parseAddresses,
  type DraftField,
  type DraftForm,
} from "../draft";
import { fileSize, messages } from "../messages";
import { useResource } from "../resource";

defineProps<{ account: Account }>();
const source = useSource();
const route = useRoute();
const router = useRouter();
const text = messages.compose;

const form = reactive<DraftForm>({
  kind: "task",
  to: "",
  cc: "",
  taskId: "",
  subject: "",
  body: "",
});
const files = ref<File[]>([]);
const errors = ref<Partial<Record<DraftField, string>>>({});
const problem = ref("");

const single = (value: unknown) => (typeof value === "string" ? value : "");
const replyId = computed(() => single(route.query.reply));
const {
  data: start,
  failure,
  loading,
  reload,
} = useResource(async () => {
  if (!replyId.value) return { taskId: await source.newTaskId(), mail: undefined };
  const mail = await source.mail("inbox", replyId.value);
  return { taskId: mail.taskId ?? "", mail };
}, [replyId, () => route.query.to]);
const original = computed(() => start.value?.mail);

const snapshot = () => JSON.stringify([form, files.value.map((file) => file.name)]);
let initial = snapshot();
watch(start, (value) => {
  if (!value) return;
  Object.assign(form, {
    kind: value.mail && !value.mail.taskId ? "general" : "task",
    to: value.mail?.from ?? single(route.query.to),
    cc: "",
    taskId: value.taskId,
    subject: value.mail?.subject ?? "",
    body: "",
  } satisfies DraftForm);
  files.value = [];
  errors.value = {};
  // Nothing that was confirmed for another draft applies to this one.
  reviewing.value = false;
  submission.value = undefined;
  initial = snapshot();
});

const formElement = useTemplateRef("formElement");
async function show(found: Partial<Record<DraftField, string>>) {
  errors.value = found;
  await nextTick();
  formElement.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

const reviewing = ref(false);
const checking = ref(false);
const sending = ref(false);
const submission = ref<Submission>();
const finished = computed(() => finishDraft(form, !!original.value));
let sendKey = "";

// A changed draft is a new mail. Repeating the same draft keeps its key.
watch([form, files], () => {
  sendKey = "";
  errors.value = {};
  problem.value = "";
});

async function review() {
  if (checking.value) return;
  problem.value = "";
  const problems = checkDraft(form, !!original.value);
  const found = Object.fromEntries(
    Object.entries(problems).map(([field, kind]) => [field, text.problems[kind]]),
  );
  if (Object.keys(found).length) return show(found);

  checking.value = true;
  const before = snapshot();
  try {
    const to = parseAddresses(form.to);
    const cc = parseAddresses(form.cc);
    const { unknown, assignable } = await source.checkRecipients([...to, ...cc]);
    if (before !== snapshot()) return;
    const unknownTo = to.filter((item) => unknown.includes(item));
    const unknownCc = cc.filter((item) => unknown.includes(item));
    if (unknownTo.length || unknownCc.length) {
      return await show({
        ...(unknownTo.length && { to: text.unknown(unknownTo) }),
        ...(unknownCc.length && { cc: text.unknown(unknownCc) }),
      });
    }
    if (form.kind === "task" && !original.value && !to.some((item) => assignable.includes(item))) {
      return await show({ to: text.noAssignee });
    }
    reviewing.value = true;
  } catch {
    problem.value = text.checkFailed;
  } finally {
    checking.value = false;
  }
}

async function send() {
  if (sending.value) return;
  sending.value = true;
  problem.value = "";
  sendKey ||= newSendKey();
  try {
    submission.value = await source.send(
      {
        to: parseAddresses(form.to),
        cc: parseAddresses(form.cc),
        ...finished.value,
        files: files.value,
        replyTo: original.value?.id,
      },
      sendKey,
    );
  } catch (error) {
    const invalid = error instanceof SourceError && error.failure === "invalid";
    problem.value = invalid ? messages.failure.invalid : text.failed;
  }
  sending.value = false;
}

const isDirty = () => !submission.value && !!start.value && snapshot() !== initial;
const leaving = ref(false);
let target: RouteLocationNormalized | undefined;
let discarded = false;
// The navigation stops at once and starts again after the decision. A guard that waits would
// lose track of the browser history if Back is used again in the meantime.
function guard(to: RouteLocationNormalized) {
  if (discarded || !isDirty()) return true;
  target = to;
  leaving.value = true;
  return false;
}
function answer(leave: boolean) {
  leaving.value = false;
  if (!leave || !target) return;
  discarded = true;
  const stop = router.afterEach(() => {
    discarded = false;
    stop();
  });
  // Repeat the original step, so that Back does not leave a second entry behind.
  const { back, forward } = window.history.state ?? {};
  if (back === target.fullPath) router.back();
  else if (forward === target.fullPath) router.forward();
  else void router.push(target.fullPath);
}
onBeforeRouteLeave(guard);
onBeforeRouteUpdate((to, from) => {
  const same = to.query.reply === from.query.reply && to.query.to === from.query.to;
  return same || guard(to);
});
const warnUnload = (event: BeforeUnloadEvent) => {
  if (isDirty()) event.preventDefault();
};
window.addEventListener("beforeunload", warnUnload);
onScopeDispose(() => window.removeEventListener("beforeunload", warnUnload));

function closeReview(open: boolean) {
  reviewing.value = open;
  if (!open && submission.value) void router.push({ name: "sent" });
}
const goBack = () => (window.history.state?.back ? router.back() : router.push({ name: "inbox" }));

function addFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  files.value = [...files.value, ...(input.files ?? [])];
  input.value = "";
}
const attachInput = useTemplateRef("attachInput");
function removeFile(index: number) {
  files.value = files.value.filter((_, position) => position !== index);
  attachInput.value?.focus();
}
// A line break in a subject would become a header break.
const setSubject = (value: unknown) => {
  form.subject = String(value ?? "").replace(/\s*[\r\n]+\s*/g, " ");
};
</script>

<template>
  <div class="ao-line ao-between">
    <div class="ao-heading">
      <h1 class="type-page" tabindex="-1">
        {{ replyId ? messages.views.reply : messages.views.compose }}
      </h1>
      <p class="ao-muted type-row">{{ account.address }}</p>
    </div>
    <AppButton kind="quiet" icon="i-lucide-chevron-left" @click="goBack">
      {{ messages.back }}
    </AppButton>
  </div>
  <section class="ao-panel">
    <ResourceState :failure="failure" :loading="loading" :ready="!!start" @retry="reload">
      <form
        ref="formElement"
        class="ao-stack compose"
        novalidate
        :aria-label="replyId ? messages.views.reply : messages.views.compose"
        @submit.prevent="review"
      >
        <div class="ao-field">
          <span class="type-label">{{ text.from }}</span>
          <span>{{ account.address }}</span>
        </div>
        <UFormField
          name="to"
          :label="text.to"
          :help="original ? undefined : text.toHelp"
          :error="errors.to"
        >
          <AppInput
            v-model="form.to"
            name="to"
            type="text"
            inputmode="email"
            autocomplete="off"
            aria-required="true"
            :readonly="!!original"
          />
        </UFormField>
        <UFormField name="cc" :label="text.cc" :help="text.ccHelp" :error="errors.cc">
          <AppInput v-model="form.cc" name="cc" type="text" inputmode="email" autocomplete="off" />
        </UFormField>
        <SelectField
          v-if="!original"
          v-model="form.kind"
          :label="text.kind"
          :options="[
            { value: 'task', label: text.task },
            { value: 'general', label: text.general },
          ]"
        />
        <UFormField
          v-if="form.kind === 'task'"
          name="taskId"
          :label="text.taskId"
          :help="original ? text.taskIdReply : text.taskIdHelp"
          :error="errors.taskId"
        >
          <AppInput
            v-model="form.taskId"
            name="taskId"
            autocomplete="off"
            spellcheck="false"
            translate="no"
            aria-required="true"
            :readonly="!!original"
            base="font-mono text-id md:text-id"
          />
        </UFormField>
        <UFormField name="subject" :label="text.subject" :error="errors.subject">
          <AppInput
            multiline
            :model-value="form.subject"
            name="subject"
            :rows="1"
            autoresize
            aria-required="true"
            :readonly="!!original"
            @update:model-value="setSubject"
            @keydown.enter.prevent
          />
        </UFormField>
        <UFormField
          name="body"
          :label="text.body"
          :help="
            form.kind === 'task'
              ? original
                ? text.replyDeclaration
                : text.newDeclaration
              : undefined
          "
          :error="errors.body"
        >
          <AppInput
            multiline
            v-model="form.body"
            name="body"
            :rows="10"
            aria-required="true"
            base="ao-editor"
          />
        </UFormField>
        <blockquote v-if="original" class="ao-quote type-row">
          <p>{{ original.originalSubject }}</p>
          <p class="mail-text">{{ original.body }}</p>
          <p v-if="original.declaration" class="type-id">(Status: {{ original.declaration }})</p>
        </blockquote>
        <div class="ao-stack">
          <div class="ao-file">
            <label class="ao-btn type-label">
              {{ text.attach }}
              <input ref="attachInput" type="file" multiple @change="addFiles" />
            </label>
          </div>
          <ul v-if="files.length" class="attachments type-row">
            <li v-for="(file, index) in files" :key="index" class="ao-line">
              <span>{{ file.name }}</span>
              <span class="ao-muted type-meta">{{ fileSize(file.size) }}</span>
              <AppButton kind="quiet" @click="removeFile(index)">
                {{ text.remove(file.name) }}
              </AppButton>
            </li>
          </ul>
        </div>
        <p v-if="problem && !reviewing" role="alert" class="ao-error type-row">{{ problem }}</p>
        <div class="ao-divider ao-line ao-submit">
          <AppButton kind="quiet" @click="goBack">{{ messages.cancel }}</AppButton>
          <AppButton type="submit" kind="primary" icon="i-lucide-send" :busy="checking">
            {{ text.send }}
          </AppButton>
        </div>
      </form>
    </ResourceState>
  </section>

  <AppDialog
    :open="reviewing"
    :title="submission ? text.submitted : text.review"
    :busy="sending"
    @update:open="closeReview"
  >
    <div v-if="submission" class="ao-stack" role="status">
      <TransportLabel :state="submission.transport" />
      <p v-if="source.notice" class="ao-notice type-row">{{ source.notice }}</p>
    </div>
    <div v-else class="ao-stack type-row">
      <dl class="envelope">
        <dt>{{ messages.mail.to }}</dt>
        <dd>{{ parseAddresses(form.to).join(", ") }}</dd>
        <template v-if="form.cc.trim()">
          <dt>{{ messages.mail.cc }}</dt>
          <dd>{{ parseAddresses(form.cc).join(", ") }}</dd>
        </template>
        <template v-if="files.length">
          <dt>{{ messages.mail.attachment }}</dt>
          <dd>{{ files.map((file) => file.name).join(", ") }}</dd>
        </template>
      </dl>
      <p class="type-subject">{{ finished.subject }}</p>
      <p class="mail-text ao-divider">{{ finished.body }}</p>
      <p v-if="source.notice" class="ao-notice">{{ source.notice }}</p>
      <p v-if="problem" role="alert" class="ao-error">{{ problem }}</p>
    </div>
    <template #actions>
      <AppButton v-if="submission" @click="closeReview(false)">{{ text.toSent }}</AppButton>
      <template v-else>
        <AppButton :unavailable="sending" @click="closeReview(false)">{{ text.edit }}</AppButton>
        <AppButton kind="primary" icon="i-lucide-send" :busy="sending" @click="send">
          {{ text.send }}
        </AppButton>
      </template>
    </template>
  </AppDialog>

  <AppDialog
    :open="leaving"
    :title="text.leave"
    :description="text.leaveEffect"
    @update:open="answer(false)"
  >
    <template #actions>
      <AppButton @click="answer(false)">{{ text.edit }}</AppButton>
      <AppButton kind="danger" @click="answer(true)">{{ text.leaveConfirm }}</AppButton>
    </template>
  </AppDialog>
</template>
