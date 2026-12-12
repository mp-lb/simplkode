// simplkode dev tool (not from T3 Code).
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { FaultyLink } from "../faultyLink.ts";
import type { Fleet } from "../FleetScenario.ts";
import { notesOf } from "../notesOf.ts";
import { type Phone, startPhone } from "../startPhone.ts";
import { until } from "../until.ts";
import { writeNotes } from "../writeNotes.ts";
import { writeNotesWithin } from "../writeNotesWithin.ts";

/**
 * The shape of most rows: a phone connects and works, `fault` happens, and
 * the phone must come back on its own and work again. Calls made while it
 * comes back may fail (today each client reconnects its own socket; see
 * the planned `firstCallAfterReconnect`), so it tries for 15 seconds.
 */
export const recoversAfter =
  (
    id: string,
    fault: (
      fleet: Fleet,
      phone: Phone & { readonly link: FaultyLink },
    ) => Effect.Effect<void, unknown>,
  ) =>
  (fleet: Fleet) =>
    Effect.gen(function* () {
      const link = yield* Effect.promise(fleet.relay.link);
      const phone = yield* startPhone({
        link,
        account: fleet.account,
        computer: fleet.computer.id,
      });
      const session = id as SessionId;
      yield* fleet.check(
        "works before",
        (yield* writeNotes(phone.app, session, "before")) === "done",
      );
      yield* fault(fleet, { ...phone, link });
      yield* fleet.check(
        "secure again",
        yield* until(() => phone.phone.online(), 30_000),
        phone.phone.state(),
      );
      const ended = yield* writeNotesWithin(phone.app, session, "after");
      yield* fleet.check("works again within 15 s", ended === "done", ended);
      yield* fleet.check(
        "the computer has it",
        (yield* notesOf(phone.app, session)) === "after",
      );
    });
