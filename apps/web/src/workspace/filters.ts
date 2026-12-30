import { computed, onScopeDispose, shallowRef, watch } from "vue";
import { useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { taskStatuses } from "./data/source";

/**
 * Status, unread and page live in the address. The search text can contain mail content,
 * so it stays in memory and never reaches the address or server logs of page requests.
 */
export function useFilters() {
  const route = useRoute();
  const router = useRouter();
  const input = shallowRef("");
  const text = shallowRef("");

  const status = computed(() => taskStatuses.find((item) => item === route.query.status));
  const unread = computed(() => route.query.unread === "1");
  const page = computed(() => {
    const value = Number(route.query.page);
    return Number.isSafeInteger(value) && value > 0 ? value : 1;
  });

  /** Any change of a filter returns to the first page and closes an expanded mail. */
  function set(changes: LocationQueryRaw) {
    const query = Object.fromEntries(
      Object.entries({ ...route.query, page: undefined, ...changes }).filter(([, value]) => value),
    );
    return router.replace({ name: route.name, query });
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(input, (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (text.value === value) return;
      text.value = value;
      if (route.query.page || route.params.messageId) void set({});
    }, 200);
  });
  onScopeDispose(() => clearTimeout(timer));

  function clear() {
    clearTimeout(timer);
    input.value = "";
    text.value = "";
    return set({ status: undefined, unread: undefined });
  }

  return { input, text, status, unread, page, set, clear };
}
