import type { ModelChoice, Provider } from "@mp-lb/simplkode-sessions";

/** Whether `model` runs on a quick chat provider, which can't work on repos. */
export const isQuickChatModel = (
  model: ModelChoice | null,
  providers: ReadonlyArray<Pick<Provider, "id" | "kind">>,
): boolean =>
  model !== null &&
  providers.some(
    (provider) =>
      provider.id === model.provider && provider.kind === "quick_chat",
  );
