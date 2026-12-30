import { effectScope, nextTick, ref } from "vue";
import { expect, it } from "vitest";
import { SourceError } from "./data/source";
import { useResource } from "./resource";

const settle = async () => {
  await nextTick();
  await new Promise((resolve) => setTimeout(resolve));
};

it("keeps the latest result if an earlier response arrives late", async () => {
  const query = ref("slow");
  const answers: Record<string, (value: string) => void> = {};
  const load = () => new Promise<string>((resolve) => (answers[query.value] = resolve));
  const { data, loading } = effectScope().run(() => useResource(load, [query]))!;
  query.value = "fast";
  await nextTick();
  answers.fast?.("fast result");
  await settle();
  answers.slow?.("slow result");
  await settle();
  expect(data.value).toBe("fast result");
  expect(loading.value).toBe(false);
});

it("keeps data after an outage but drops records that are no longer allowed", async () => {
  const errors: unknown[] = [undefined, new TypeError("Offline"), new SourceError("denied")];
  const load = async () => {
    const error = errors.shift();
    if (error) throw error;
    return "mail";
  };
  const { data, failure, reload } = effectScope().run(() => useResource(load))!;
  await settle();
  expect(data.value).toBe("mail");
  await reload();
  expect([data.value, failure.value]).toEqual(["mail", "unavailable"]);
  await reload();
  expect([data.value, failure.value]).toEqual([undefined, "denied"]);
});
