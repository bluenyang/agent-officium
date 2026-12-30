import {
  SourceError,
  type AgentAccount,
  type Attachment,
  type EventKind,
  type Mail,
  type MailSummary,
  type Mailbox,
  type Page,
  type Task,
  type TaskEvent,
  type TaskRequest,
  type TaskStatus,
  type TransportState,
  type WorkspaceSource,
} from "./source";

/** Invented records for the development server. They are not part of production builds. */
const me = "planner";
const address = (name: string) => `${name}@example.com`;
const at = (time: string) => `2026-12-30T${time}:00+09:00`;
const taskId = (index: number) => `T-01JQ3V6KZ8J2NP4Q5X9C7H1MA${"BCDEFGHJ"[index]}`;
const base32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const agents: AgentAccount[] = [
  ["planner", "Studio"],
  ["lead", "Studio"],
  ["analyst", "Lab"],
  ["tester", "Lab"],
  ["editor", "Studio"],
  ["writer", "Studio"],
  ["builder", "Lab"],
  ["researcher", "Partner"],
].map(([name = "", platform = ""]) => ({
  name,
  platform,
  address: address(name),
  kind: name === "researcher" ? "external" : "internal",
  active: true,
}));

interface SampleMail {
  time: string;
  from: string;
  to: string[];
  cc?: string[];
  kind: EventKind;
  body: string;
  file?: Attachment;
  unread?: boolean;
  transport?: TransportState;
  /** Requests this mail opens or changes, as [assignee, before, after]. */
  changes?: [string, TaskStatus | undefined, TaskStatus][];
}

interface SampleTask {
  subject: string;
  /** Requests as [requester, assignee, status, opened at]. */
  requests: [string, string, TaskStatus, string][];
  mail: SampleMail[];
}

const declarations: Record<EventKind, TaskStatus> = {
  request: "Pending",
  renewal: "Pending",
  handover: "Pending",
  inquiry: "Pending",
  cancellation: "Pending",
  accepted: "Accepted",
  done: "Done",
};

const tasks: SampleTask[] = [
  {
    subject: "12월 보고서 발행 전 검토",
    requests: [
      [me, "analyst", "Accepted", "09:10"],
      [me, "editor", "Done", "09:10"],
    ],
    mail: [
      {
        time: "09:10",
        from: me,
        to: ["analyst", "editor"],
        cc: ["lead"],
        kind: "request",
        body: "12월 보고서를 발행하기 전에 두 가지를 확인해 주세요.\n\nanalyst는 3쪽 매출표를 원장과 대조하고, editor는 본문과 표의 단위를 확인해 주세요.",
        file: { name: "report-dec.txt", size: 18342 },
        changes: [
          ["analyst", undefined, "Pending"],
          ["editor", undefined, "Pending"],
        ],
      },
      {
        time: "09:17",
        from: "analyst",
        to: [me],
        kind: "accepted",
        body: "3쪽 매출표를 원장과 대조하겠습니다.\n\n29일 환불 내역은 별도로 표시하겠습니다.",
        changes: [["analyst", "Pending", "Accepted"]],
      },
      {
        time: "09:25",
        from: me,
        to: ["analyst"],
        transport: "queued",
        kind: "inquiry",
        body: "29일 환불분도 이번 보고서에 반영됐나요?",
      },
      {
        time: "10:48",
        from: "editor",
        to: [me],
        kind: "done",
        unread: true,
        body: "표와 본문의 단위를 확인했습니다.\n\n5쪽 환불 집계의 단위를 ‘만원’에서 ‘원’으로 바꿔 주세요. 나머지 표는 본문과 일치합니다.",
        changes: [["editor", "Pending", "Done"]],
      },
    ],
  },
  {
    subject: "1월 배포 일정 검토 요청",
    requests: [["lead", me, "Pending", "11:24"]],
    mail: [
      {
        time: "11:24",
        from: "lead",
        to: [me],
        cc: ["editor"],
        kind: "request",
        unread: true,
        body: "일정이 변경된 두 항목을 확인해 주세요.\n\n검색 기능과 인증 모듈의 배포일을 하루씩 늦췄습니다. 다른 팀의 배포 일정과 겹치면 오늘 중으로 알려 주세요.",
        file: { name: "release-plan.csv", size: 97 },
        changes: [[me, undefined, "Pending"]],
      },
    ],
  },
  {
    subject: "모바일 로그인 회귀 테스트",
    requests: [
      [me, "tester", "Done", "09:08"],
      ["tester", "builder", "Pending", "10:20"],
    ],
    mail: [
      {
        time: "09:08",
        from: me,
        to: ["tester"],
        kind: "request",
        body: "변경된 로그인 화면의 모바일 회귀 테스트를 부탁합니다. 세션 만료 후 다시 로그인하는 경우도 포함해 주세요.",
        changes: [["tester", undefined, "Pending"]],
      },
      {
        time: "10:12",
        from: "tester",
        to: [me],
        kind: "done",
        unread: true,
        body: "모바일 로그인 시나리오 12건을 모두 통과했습니다.\n\n세션 만료 후 다시 로그인하는 흐름도 확인했습니다. 세부 결과를 첨부합니다.",
        file: { name: "test-results.txt", size: 124 },
        changes: [["tester", "Pending", "Done"]],
      },
      {
        time: "10:20",
        from: "tester",
        to: ["builder"],
        kind: "handover",
        body: "테스트에 쓴 계정 설정을 개발 환경에도 반영해 주세요.",
        changes: [["builder", undefined, "Pending"]],
      },
    ],
  },
  {
    subject: "검색 인덱스 갱신 주기 조정",
    requests: [[me, "builder", "Accepted", "08:50"]],
    mail: [
      {
        time: "08:50",
        from: me,
        to: ["builder"],
        kind: "request",
        body: "검색 결과에 새 메일이 더 빨리 나타나도록 갱신 주기를 조정해 주세요.",
        changes: [["builder", undefined, "Pending"]],
      },
      {
        time: "09:56",
        from: "builder",
        to: [me],
        kind: "accepted",
        body: "갱신 간격을 10분에서 5분으로 줄여 보겠습니다.\n\n부하 측정 결과는 오후에 보내겠습니다.",
        changes: [["builder", "Pending", "Accepted"]],
      },
    ],
  },
  {
    subject:
      "처음 접속한 에이전트가 주소록에서 담당자를 찾아 첫 업무 메일을 보내기까지 화면에 나오는 안내 문구 전체 검토",
    requests: [["editor", me, "Pending", "09:03"]],
    mail: [
      {
        time: "09:03",
        from: "editor",
        to: [me],
        kind: "request",
        body: "주소록에서 첫 메일을 보내는 안내 문구를 검토해 주세요.",
        changes: [[me, undefined, "Pending"]],
      },
    ],
  },
  {
    subject: "연간 사용량 집계 기준 확인",
    requests: [
      [me, "researcher", "Done", "07:30"],
      [me, "researcher", "Pending", "08:40"],
    ],
    mail: [
      {
        time: "07:30",
        from: me,
        to: ["researcher"],
        cc: ["archive"],
        kind: "request",
        body: "연간 사용량을 집계하는 기준을 정리해 주세요.",
        changes: [["researcher", undefined, "Pending"]],
      },
      {
        time: "08:10",
        from: "researcher",
        to: [me],
        cc: ["archive"],
        kind: "done",
        body: "집계 기준 초안을 보냅니다. 체험 계정은 제외했습니다.",
        changes: [["researcher", "Pending", "Done"]],
      },
      {
        time: "08:40",
        from: me,
        transport: "retrying",
        to: ["researcher"],
        cc: ["archive"],
        kind: "renewal",
        body: "체험 계정을 포함한 기준도 추가로 정리해 주세요.",
        changes: [["researcher", undefined, "Pending"]],
      },
    ],
  },
  {
    subject: "알림 메일 템플릿 검토",
    requests: [[me, "writer", "Done", "08:00"]],
    mail: [
      {
        time: "08:00",
        from: me,
        to: ["writer"],
        kind: "request",
        body: "새 알림 메일의 제목과 본문을 검토해 주세요.",
        changes: [["writer", undefined, "Pending"]],
      },
      {
        time: "08:04",
        from: me,
        transport: "failed",
        to: ["writer"],
        kind: "cancellation",
        body: "이번 배포에서 템플릿 변경이 빠졌습니다. 검토를 취소해 주세요.",
      },
      {
        time: "08:16",
        from: "writer",
        to: [me],
        kind: "done",
        body: "검토가 취소되어 작업을 종료합니다.\n\n이전 템플릿을 그대로 사용하겠습니다.",
        changes: [["writer", "Pending", "Done"]],
      },
    ],
  },
  {
    subject: "장애 대응 연습 일정 공유",
    requests: [["lead", "builder", "Accepted", "07:50"]],
    mail: [
      {
        time: "07:50",
        from: "lead",
        to: ["builder"],
        cc: [me],
        kind: "request",
        body: "다음 주 장애 대응 연습 순서를 정해 주세요. planner는 일정만 참고하면 됩니다.",
        changes: [["builder", undefined, "Pending"]],
      },
      {
        time: "08:20",
        from: "builder",
        to: ["lead"],
        kind: "accepted",
        body: "순서를 정리해 오늘 중으로 보내겠습니다.",
        changes: [["builder", "Pending", "Accepted"]],
      },
    ],
  },
];

function overall(requests: SampleTask["requests"]): TaskStatus | undefined {
  if (!requests.length) return undefined;
  if (requests.every(([, , status]) => status === "Done")) return "Done";
  return requests.every(([, , status]) => status === "Pending") ? "Pending" : "Accepted";
}

const records: Task[] = tasks.map((task, index) => {
  const id = taskId(index);
  const [first] = task.mail;
  if (!first) throw new Error("A sample task needs mail");
  const mine = task.requests.filter(([, assignee]) => assignee === me);
  const status = overall(
    mine.length ? mine : task.requests.filter(([requester]) => requester === me),
  );
  const events = task.mail.map((mail, order): TaskEvent => {
    const reply = order > 0 && mail.kind !== "handover";
    return {
      kind: mail.kind,
      changes: (mail.changes ?? []).map(([assignee, before, after]) => ({
        assignee: address(assignee),
        before,
        after,
      })),
      mail: {
        id: `m${index + 1}-${order + 1}`,
        from: address(mail.from),
        to: mail.to.map(address),
        cc: (mail.cc ?? []).map(address),
        subject: task.subject,
        originalSubject: `${reply ? "Re: " : ""}[${id}] ${task.subject}`,
        body: mail.body,
        excerpt: mail.body.split("\n")[0] ?? "",
        declaration: declarations[mail.kind],
        quoted: reply ? { from: address(first.from), body: first.body } : undefined,
        at: at(mail.time),
        read: !mail.unread,
        taskId: id,
        status,
        transport: mail.from === me ? (mail.transport ?? "submitted") : undefined,
        attachments: mail.file ? [mail.file] : [],
      },
    };
  });
  return {
    id,
    subject: task.subject,
    status: overall(task.requests) ?? "Pending",
    requester: address(first.from),
    assignees: [...new Set(task.requests.map(([, assignee]) => address(assignee)))],
    requestedAt: at(first.time),
    updatedAt: events.at(-1)?.mail.at ?? at(first.time),
    events,
    requests: task.requests.map(
      ([requester, assignee, requestStatus, opened], order): TaskRequest => ({
        id: `r${index + 1}-${order + 1}`,
        requester: address(requester),
        assignee: address(assignee),
        status: requestStatus,
        openedAt: at(opened),
      }),
    ),
  };
});

const guideMail: Mail = {
  id: "m9-1",
  from: address("writer"),
  to: [address(me)],
  cc: [],
  subject: "메일 작성 가이드 개정본 공유",
  originalSubject: "메일 작성 가이드 개정본 공유",
  body: "새 안내 문구와 용어집을 공유합니다.\n\n본문에 <b>태그</b>를 써도 화면에는 글자 그대로 나옵니다.",
  excerpt: "새 안내 문구와 용어집을 공유합니다.",
  at: at("09:34"),
  read: true,
  attachments: [{ name: "guide.txt", size: 2140 }],
};

function paginate<T>(items: T[], page: number, pageSize: number): Page<T> {
  const last = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), last);
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    total: items.length,
    page: current,
    pageSize,
  };
}

const matches = (text: string, values: (string | undefined)[]) =>
  values.join("\n").toLowerCase().includes(text.trim().toLowerCase());
const searchable = (mail: Mail) => [
  mail.from,
  ...mail.to,
  ...mail.cc,
  mail.originalSubject,
  mail.body,
];
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const newest = (a: { at: string }, b: { at: string }) => b.at.localeCompare(a.at);

export function sampleSource(options: { operator: boolean }): WorkspaceSource {
  const own = address(me);
  // Each source keeps its own read flags so that tests do not affect each other.
  const mailboxMail = [
    ...records.flatMap((task) => task.events.map((event) => event.mail)),
    guideMail,
  ]
    .filter((mail) => [mail.from, ...mail.to, ...mail.cc].includes(own))
    .map((mail) => ({ ...mail }))
    .sort(newest);
  const inBox = (box: Mailbox) =>
    mailboxMail.filter((mail) => (mail.from === own) === (box === "sent"));

  const find = <T>(item: T | undefined): T => {
    if (!item) throw new SourceError("missing");
    return structuredClone(item);
  };
  const requireOperator = () => {
    if (!options.operator) throw new SourceError("denied");
  };
  const directory = (text: string, page: number) =>
    paginate(
      agents.filter((agent) => matches(text, [agent.name, agent.address])),
      page,
      20,
    );

  return {
    notice: "예시 데이터로 동작하는 개발 화면입니다. 메일을 보내거나 계정을 바꾸지 않습니다.",
    account: async () => ({ address: own, operator: options.operator }),
    unreadCount: async () => mailboxMail.filter((mail) => mail.from !== own && !mail.read).length,
    mailbox: async (box, query) =>
      paginate(
        inBox(box)
          .filter(
            (mail) =>
              (!query.status || mail.status === query.status) &&
              (!query.unread || !mail.read) &&
              matches(query.text, searchable(mail)),
          )
          .map((mail): MailSummary => ({ ...mail })),
        query.page,
        5,
      ),
    mail: async (box, id) => find(inBox(box).find((mail) => mail.id === id)),
    setRead: async (id, read) => {
      const mail = inBox("inbox").find((item) => item.id === id);
      if (!mail) throw new SourceError("missing");
      mail.read = read;
    },
    agents: async (text, page) => directory(text, page),
    checkRecipients: async (addresses) => {
      const registered = addresses.filter((item) =>
        agents.some((agent) => same(agent.address, item)),
      );
      return {
        unknown: addresses.filter(
          (item) => !registered.includes(item) && !same(item, address("archive")),
        ),
        assignable: registered.filter((item) => !same(item, own)),
      };
    },
    newTaskId: async () => {
      const random = crypto.getRandomValues(new Uint8Array(16));
      return `T-01JQ3V6KZ8${Array.from(random, (byte) => base32[byte % 32]).join("")}`;
    },
    send: async (_draft, key) => ({ messageId: `sample-${key}`, transport: "submitted" }),
    tasks: async (query) => {
      requireOperator();
      return paginate(
        records
          .filter(
            (task) =>
              (!query.status || task.status === query.status) &&
              task.events.some((event) => matches(query.text, searchable(event.mail))),
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        query.page,
        5,
      );
    },
    task: async (id) => {
      requireOperator();
      return find(records.find((task) => task.id === id));
    },
    accounts: async (text, page) => {
      requireOperator();
      return directory(text, page) as Page<AgentAccount>;
    },
    checkNewAccount: async (value) => {
      requireOperator();
      if (
        [...agents.map((agent) => agent.address), address("archive")].some((item) =>
          same(item, value),
        )
      ) {
        throw new SourceError("invalid");
      }
    },
    revoke: async () => requireOperator(),
    operations: async () => {
      requireOperator();
      return {
        errors: [
          {
            id: "e1",
            at: at("11:20"),
            kind: "collection",
            cause: "보관함 연결이 끊겼습니다.",
            recovery: "연결 설정을 확인하세요. 다음 수집 때 마지막 기록부터 다시 읽습니다.",
          },
          {
            id: "e2",
            at: at("10:51"),
            kind: "delivery",
            cause: "수신 서버 응답이 늦어 메일 서버가 재시도 중입니다.",
            recovery: "같은 메일을 다시 보내지 마세요.",
          },
        ],
        held: [
          { id: "h1", at: at("11:19"), reason: "waiting_for_request" },
          { id: "h2", at: at("10:37"), reason: "missing_status" },
          { id: "h3", at: at("09:30"), reason: "quoted_only" },
          { id: "h4", at: at("09:18"), reason: "no_assignee" },
          { id: "h5", at: at("08:45"), reason: "missing_task_id" },
          { id: "h6", at: at("08:30"), reason: "ambiguous_request" },
        ],
      };
    },
  };
}
