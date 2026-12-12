// simplkode dev tool (not from T3 Code).
// The fake fleet: real throwaway servers and the real relay, with a faulty
// link in front of every device, run through the fleet's failure table
// (docs/internals/fleet.md). Narrow it with FLEET_SCENARIOS=name,name.
// Needs no model: scenarios drive the app's labels, not agents.
import * as Effect from "effect/Effect";
import { faultyRelay } from "./faultyRelay.ts";
import type { FleetScenario } from "./FleetScenario.ts";
import { fleetScenarios } from "./fleetScenarios.ts";
import type { FaultyLink } from "./faultyLink.ts";
import { startComputer } from "./startComputer.ts";

const account = "fleet-account";
const only = process.env.FLEET_SCENARIOS?.split(",").filter(Boolean);

// Each row's computers get the next ports from here.
let nextPort = 3895;

const runOne = (scenario: FleetScenario) =>
  Effect.gen(function* () {
    if (!scenario.run) return { outcome: "planned" as const, failed: [] };
    const failed: Array<string> = [];
    const relay = yield* Effect.acquireRelease(
      Effect.promise(faultyRelay),
      (started) => Effect.promise(started.stop),
    );
    const addComputerOn = (link: FaultyLink) =>
      Effect.acquireRelease(
        Effect.promise(() =>
          startComputer({ port: nextPort++, account, link }),
        ),
        (started) => Effect.promise(started.stop),
      );
    const computerLink = yield* Effect.promise(relay.link);
    const computer = yield* addComputerOn(computerLink);
    yield* scenario
      .run({
        relay,
        computer,
        addComputer: Effect.flatMap(Effect.promise(relay.link), addComputerOn),
        computerLink,
        account,
        check: (name, ok, detail) =>
          Effect.sync(() => {
            if (!ok)
              failed.push(
                detail === undefined
                  ? name
                  : `${name}: ${JSON.stringify(detail)}`,
              );
          }),
      })
      .pipe(
        Effect.timeoutOption("90 seconds"),
        Effect.tap((ended) =>
          Effect.sync(() => {
            if (ended._tag === "None") failed.push("timed out");
          }),
        ),
        Effect.catchCause((cause) =>
          Effect.sync(() => failed.push(`threw: ${String(cause)}`)),
        ),
      );
    return {
      outcome: failed.length === 0 ? ("pass" as const) : ("fail" as const),
      failed,
    };
  }).pipe(Effect.scoped);

const marks = { pass: "PASS   ", fail: "FAIL   ", planned: "PLANNED" };

const main = Effect.gen(function* () {
  const scenarios = fleetScenarios.filter(
    (scenario) => !only || only.includes(scenario.name),
  );
  const counts = { pass: 0, fail: 0, planned: 0 };

  for (const scenario of scenarios) {
    const started = Date.now();
    const { outcome, failed } = yield* runOne(scenario);
    counts[outcome]++;
    const stage = scenario.stage ? ` (stage ${scenario.stage})` : "";
    const seconds =
      outcome === "planned"
        ? ""
        : ` ${((Date.now() - started) / 1000).toFixed(1)}s`;
    console.log(
      `${marks[outcome]} ${scenario.name}${stage}${seconds}: ${scenario.description}`,
    );
    for (const failure of failed) console.log(`          ${failure}`);
  }

  console.log(
    `\n${counts.pass} passed, ${counts.fail} failed, ${counts.planned} planned`,
  );
  if (counts.fail > 0) process.exitCode = 1;
}).pipe(Effect.scoped);

await Effect.runPromise(main);
process.exit();
