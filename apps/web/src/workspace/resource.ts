import { onScopeDispose, shallowRef, watch, type WatchSource } from "vue";
import { SourceError, type Failure } from "./data/source";

/**
 * Loads data again whenever a trigger changes. The last data stays available during a reload
 * and a slow earlier response never replaces a later one.
 */
export function useResource<T>(load: () => Promise<T>, triggers: WatchSource[] = []) {
  const data = shallowRef<T>();
  const failure = shallowRef<Failure>();
  const loading = shallowRef(false);
  let latest = 0;

  async function reload() {
    const current = ++latest;
    loading.value = true;
    try {
      const result = await load();
      if (current !== latest) return;
      data.value = result;
      failure.value = undefined;
    } catch (error) {
      if (current !== latest) return;
      failure.value = error instanceof SourceError ? error.failure : "unavailable";
      // Restricted or missing records must not stay visible behind the message.
      if (failure.value !== "unavailable") data.value = undefined;
    }
    loading.value = false;
  }

  watch(triggers, reload, { immediate: true });
  onScopeDispose(() => {
    latest++;
  });
  return { data, failure, loading, reload };
}
