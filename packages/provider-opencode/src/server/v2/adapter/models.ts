import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { Model, Provider } from "@opencode/client/effect";

export type ModelRef = ReturnType<typeof Model.Ref.make>;

// A saved or inherited variant the catalog model does not list makes OpenCode reject the turn.
export const modelRef = (
  selection: ProviderAdapter.ProviderAdapterTurnInput["modelSelection"],
  listedVariants: ReadonlySet<string> | undefined,
) => {
  const parsed = OpenCodeRuntime.parseOpenCodeModelSlug(selection.model);
  if (parsed === null) return undefined;
  const selected = OpenCodeRuntime.openCodeVariant(selection);
  const variant =
    selected === undefined || listedVariants === undefined || listedVariants.has(selected)
      ? selected
      : undefined;
  return Model.Ref.make({
    providerID: Provider.ID.make(parsed.providerID),
    id: Model.ID.make(parsed.modelID),
    ...(variant === undefined ? {} : { variant: Model.VariantID.make(variant) }),
  });
};

export const malformedModel = (model: string) =>
  `OpenCode model '${model}' must use provider/model format`;

// OpenCode 2 reports a session created without a variant as variant "default".
export const sameModel = (left: ModelRef, right: ModelRef | undefined) =>
  left.providerID === right?.providerID &&
  left.id === right?.id &&
  (left.variant ?? "default") === (right?.variant ?? "default");
