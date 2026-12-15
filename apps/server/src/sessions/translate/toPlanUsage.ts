import type {
  ServerProvider,
  ServerProviderUsageWindow,
} from "@mp-lb/simplkode-contracts";
import type { Provider } from "@mp-lb/simplkode-sessions";

type Source = Pick<
  ServerProvider,
  "driver" | "models" | "usageLimits" | "auth"
>;

const coveredModels = (provider: Source, limit: ServerProviderUsageWindow) => {
  const go = provider.driver === "opencode" && limit.id.startsWith("go_");
  // Claude reports scoped weekly limits by display name, without model ids.
  const family =
    provider.driver === "claudeAgent" && limit.id.startsWith("seven_day_")
      ? limit.id.slice("seven_day_".length)
      : null;
  if (!limit.providerIds && !go && !family) return limit.modelIds ?? null;

  return provider.models
    .filter(({ slug, name }) => {
      if (limit.modelIds && !limit.modelIds.includes(slug)) return false;
      if (go && !slug.startsWith("opencode-go/")) return false;
      if (limit.providerIds && !limit.providerIds.includes(slug.split("/")[0]!))
        return false;
      if (!family || limit.modelIds) return true;
      return [slug, name].some((value) =>
        `_${value.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_`.includes(
          `_${family}_`,
        ),
      );
    })
    .map(({ slug }) => slug);
};

export const toPlanUsage = (provider: Source): Provider["planUsage"] => {
  const usage = provider.usageLimits;
  if (!usage?.windows.length || usage.unavailable) return undefined;

  return {
    plan: provider.auth.label ?? null,
    checkedAt: usage.checkedAt,
    windows: usage.windows.map((limit) => ({
      id: limit.id,
      label:
        limit.windowDurationMins === 300
          ? limit.label.replace(/Session$/, "5 hours")
          : limit.label,
      remaining: 100 - limit.usedPercent,
      resetsAt: limit.resetsAt ?? null,
      models: coveredModels(provider, limit),
      extraSpend:
        (provider.driver === "codex" && limit.id === "individual") ||
        (provider.driver === "claudeAgent" && limit.id === "monthly_spend"),
    })),
  };
};
