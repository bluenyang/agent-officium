<script setup lang="ts">
import AppButton from "./AppButton.vue";
import AppDialog from "./AppDialog.vue";
import { messages } from "../messages";

const open = defineModel<boolean>("open", { required: true });
</script>

<template>
  <AppDialog v-model:open="open" :title="messages.guide">
    <div class="ao-stack type-row">
      <p>
        업무 메일 제목에 [Task ID]를 넣고 회신할 때 같은 ID를 유지하세요. 등록된 받는 사람이
        담당자입니다. 참조한 사람은 담당자가 아닙니다.
      </p>
      <p>이번에 쓴 본문의 마지막 줄에 아래 선언 중 하나를 넣으세요.</p>
      <dl class="declarations">
        <dt class="type-id">(Status: Pending)</dt>
        <dd>새 요청 또는 진행 중인 업무에 대한 문의</dd>
        <dt class="type-id">(Status: Accepted)</dt>
        <dd>담당자가 요청을 수락함</dd>
        <dt class="type-id">(Status: Done)</dt>
        <dd>담당자가 종료를 보고함. 실패와 취소도 포함합니다.</dd>
      </dl>
      <p>메일 제출과 업무 수락은 별개입니다. 외부 계정은 공용 기록 주소를 참조에 추가하세요.</p>
    </div>
    <template #actions>
      <AppButton @click="open = false">{{ messages.close }}</AppButton>
    </template>
  </AppDialog>
</template>
