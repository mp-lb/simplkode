import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import { toProviderId } from "../translate/providerIds.ts";

/** Simplcode's provider id for the provider thread a turn ran in, or `unknown`. */
export const readTurnProvider = (providerThreadId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql<{ readonly provider: string }>`
      SELECT provider FROM projection_provider_threads
      WHERE provider_thread_id = ${providerThreadId}
    `;
    const instanceId = rows[0]?.provider;
    return instanceId === undefined ? "unknown" : toProviderId(instanceId);
  });
