import { nextTick } from "vue";
import { createRouter, type RouteLocationNormalized, type RouterHistory } from "vue-router";
import { messages } from "./messages";

type ViewName = keyof typeof messages.views;

declare module "vue-router" {
  interface RouteMeta {
    view: ViewName;
    area?: "mail" | "admin";
  }
}

// Expanding a mail or changing a filter stays on the same screen and keeps the focus.
const screen = (route: RouteLocationNormalized) =>
  `${route.meta.view}/${String(route.params.taskId ?? "")}`;

export function focusHeading() {
  document.querySelector<HTMLElement>("#main h1")?.focus({ preventScroll: true });
}

export function createWorkspaceRouter(history: RouterHistory) {
  const router = createRouter({
    history,
    // A new screen starts at its heading, which also receives the focus.
    scrollBehavior: (to, from) => (screen(to) === screen(from) ? false : { top: 0 }),
    routes: [
      { path: "/mail", redirect: "/mail/inbox" },
      { path: "/admin", redirect: "/admin/tasks" },
      {
        path: "/mail/inbox/:messageId?",
        name: "inbox",
        meta: { view: "inbox", area: "mail" },
        props: { box: "inbox" },
        component: () => import("./views/MailboxView.vue"),
      },
      {
        path: "/mail/sent/:messageId?",
        name: "sent",
        meta: { view: "sent", area: "mail" },
        props: { box: "sent" },
        component: () => import("./views/MailboxView.vue"),
      },
      {
        path: "/mail/compose",
        name: "compose",
        meta: { view: "compose", area: "mail" },
        component: () => import("./views/ComposeView.vue"),
      },
      {
        path: "/mail/directory",
        name: "directory",
        meta: { view: "directory", area: "mail" },
        component: () => import("./views/DirectoryView.vue"),
      },
      {
        path: "/admin/tasks",
        name: "tasks",
        meta: { view: "tasks", area: "admin" },
        component: () => import("./views/PlannedView.vue"),
      },
      {
        path: "/admin/tasks/:taskId",
        name: "task",
        meta: { view: "task", area: "admin" },
        component: () => import("./views/PlannedView.vue"),
      },
      {
        path: "/admin/accounts",
        name: "accounts",
        meta: { view: "accounts", area: "admin" },
        component: () => import("./views/PlannedView.vue"),
      },
      {
        path: "/admin/operations",
        name: "operations",
        meta: { view: "operations", area: "admin" },
        component: () => import("./views/PlannedView.vue"),
      },
      {
        path: "/:path(.*)*",
        name: "missing",
        meta: { view: "missing" },
        component: () => import("./views/MissingView.vue"),
      },
    ],
  });

  const requested = (route: RouteLocationNormalized) => (route.redirectedFrom ?? route).fullPath;
  let initial: string | undefined;
  router.beforeEach((to) => {
    initial ??= requested(to);
  });
  router.afterEach(async (to, from, failure) => {
    if (failure) return;
    document.title = `${messages.views[to.meta.view]} | Agent Officium`;
    // A link can be used before the first screen has loaded. That still counts as moving.
    const opening = !from.matched.length && requested(to) === initial;
    if (opening || screen(to) === screen(from)) return;
    await nextTick();
    focusHeading();
  });
  return router;
}
