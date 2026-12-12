// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import type { FleetScenario } from "../FleetScenario.ts";
import { startPhone } from "../startPhone.ts";
import { until } from "../until.ts";

export const wrongPin: FleetScenario = {
  name: "wrongPin",
  description: "A phone with the wrong PIN is refused and told why",
  run: ({ relay, account, check }) =>
    Effect.gen(function* () {
      const { phone } = yield* startPhone({
        link: yield* Effect.promise(relay.link),
        account,
        pin: "000000",
      });
      const refused = yield* until(() => {
        const security = phone.security();
        return security.step === "needsPin" && security.problem === "wrongPin";
      });
      yield* check("refused with wrongPin", refused, phone.security());
    }),
};
