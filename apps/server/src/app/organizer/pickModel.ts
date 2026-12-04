import type { ModelChoice, Provider } from "@mp-lb/simplcode-sessions";

/** `choice` if it names a real provider and one of its models, else null. */
export function pickModel(
  choice: { readonly provider: string; readonly model: string } | null,
  providers: ReadonlyArray<Provider>,
): ModelChoice | null {
  if (choice === null) return null;

  const provider = providers.find(
    (p) => p.id.toLowerCase() === choice.provider.trim().toLowerCase(),
  );
  const model = provider?.models.find(
    (m) => m.id.toLowerCase() === choice.model.trim().toLowerCase(),
  );

  return provider && model ? { provider: provider.id, model: model.id } : null;
}
