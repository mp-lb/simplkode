import { assert, it } from "@effect/vitest";

import { ProviderInstanceId } from "@mp-lb/simplkode-contracts";
import { createModelSelection } from "@mp-lb/simplkode-shared/model";

import { getCodexServiceTierOptionValue } from "./codexModelOptions.ts";

it("keeps legacy persisted fast mode selections working", () => {
  const selection = createModelSelection(ProviderInstanceId.make("codex"), "gpt-5.4", [
    { id: "fastMode", value: true },
  ]);

  assert.equal(getCodexServiceTierOptionValue(selection), "fast");
});
