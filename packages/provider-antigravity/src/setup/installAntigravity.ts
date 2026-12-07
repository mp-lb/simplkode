import { IntegrationFailed, type IntegrationContext } from "@mp-lb/simplkode-integration-core";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { AntigravityInstallation } from "../server/AntigravityInstallation.ts";
import { installProgress } from "./installProgress.ts";

const isRunning = (phase: string) =>
  phase === "downloading" || phase === "extracting" || phase === "verifying";

/**
 * Installs Antigravity's CLI with the engine's own installer (which downloads
 * Google's release, checks it and test-runs it), showing its progress. If the
 * action is stopped, so is the install.
 */
export const installAntigravity = (context: IntegrationContext) =>
  Effect.gen(function* () {
    const installation = yield* AntigravityInstallation;
    const started = yield* installation.start.pipe(
      Effect.mapError((error) => new IntegrationFailed({ message: error.detail })),
    );
    const operationId = started.operationId;
    const ended = yield* installation.changes.pipe(
      Stream.filter((state) => state.operationId === operationId || operationId === null),
      Stream.tap((state) => {
        const text = installProgress(state);
        return text === null ? Effect.void : context.report({ _tag: "progress", text });
      }),
      Stream.takeUntil((state) => !isRunning(state.phase)),
      Stream.runLast,
    ).pipe(
      Effect.onInterrupt(() =>
        operationId === null ? Effect.void : Effect.ignore(installation.cancel(operationId)),
      ),
    );
    const last = ended._tag === "Some" ? ended.value : started;
    if (last.phase !== "succeeded" && last.phase !== "idle")
      return yield* new IntegrationFailed({
        message: last.message ?? "Antigravity couldn't be installed.",
      });
    return `Installed Antigravity${last.installedVersion ? ` ${last.installedVersion}` : ""}.`;
  });
