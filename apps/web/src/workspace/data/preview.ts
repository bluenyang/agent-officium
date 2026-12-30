import { sampleSource } from "./sample";
import { SourceError, type Page, type WorkspaceSource } from "./source";

/**
 * Development switches, read once when the page loads.
 * `?as=agent` drops the operator role. `?preview=loading|empty|error|denied` forces a data state.
 */
export function previewSource(params: URLSearchParams): WorkspaceSource {
  const source = sampleSource({ operator: params.get("as") !== "agent" });
  const preview = params.get("preview");
  if (!preview) return source;

  function force<A extends unknown[], T>(load: (...args: A) => Promise<T>, empty?: T) {
    return async (...args: A): Promise<T> => {
      if (preview === "loading") return new Promise<T>(() => {});
      if (preview === "error") throw new SourceError("unavailable");
      if (preview === "denied") throw new SourceError("denied");
      if (preview === "empty" && empty !== undefined) return empty;
      return load(...args);
    };
  }
  const none: Page<never> = { items: [], total: 0, page: 1, pageSize: 5 };
  return {
    ...source,
    mailbox: force(source.mailbox, none),
    agents: force(source.agents, none),
    tasks: force(source.tasks, none),
    task: force(source.task),
    accounts: force(source.accounts, none),
    operations: force(source.operations, { errors: [], held: [] }),
  };
}
