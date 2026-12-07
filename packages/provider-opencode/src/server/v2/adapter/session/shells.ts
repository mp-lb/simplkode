import * as Shell from "@opencode/schema/shell";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { compareSemverVersions } from "@mp-lb/simplkode-shared/semver";
import type { ThreadState } from "../sessionState.ts";
import { ref, stringField } from "../fields.ts";
import { INVENTORY_TIMEOUT } from "../constants.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionTools } from "./tools.ts";

/** Background shells: their output, roster entries, stopping and recovery. */
export const makeOpenCode2SessionShells = (
  ctx: OpenCode2SessionInput
    & OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionTools,
) => {
  const {
    clientCell,
    connectionCell,
    driver,
    emit,
    emitTool,
    hasBackground,
    idAllocator,
    input,
    lock,
    ownerOf,
    requestTurn,
    sessionsOf,
    shellInfo,
    shells,
    syncRosterAncestors,
    threads,
  } = ctx;
  const fetchShellOutput = Effect.fn("OpenCode2Adapter.fetchShellOutput")(function* (
    id: string,
    snapshot: { directory: string; cursor: number; output: string },
    settled = false,
  ) {
    let { cursor, output } = snapshot;
    // Bound each read and retained UI text; the native byte cursor must never use JS string lengths.
    for (let page = 0; page < (settled ? 5 : 4); page++) {
      const { data } = yield* clientCell.value.shell.output({
        id: Shell.ID.make(id),
        location: { directory: snapshot.directory },
        cursor,
        limit: 65536,
      });
      output = (output + data.output).slice(-262144);
      const previous = cursor;
      cursor = data.cursor;
      if (data.cursor >= data.size || data.cursor <= previous) break;
      if (settled && data.size - data.cursor > 262144) {
        cursor = data.size - 262144;
        output = "";
      }
    }
    return { cursor, output };
  }, Effect.timeout(INVENTORY_TIMEOUT));

  const readShellOutput = Effect.fn("OpenCode2Adapter.readShellOutput")(function* (
    id: string,
    settled = false,
  ) {
    const shell = shells.get(id);
    if (shell === undefined) return;
    const output = yield* fetchShellOutput(
      id,
      {
        directory: shell.state.directory,
        cursor: shell.cursor,
        output: shell.output,
      },
      settled,
    );
    Object.assign(shell, output);
  });

  const emitShell = Effect.fnUntraced(function* (
    id: string,
    status: "running" | "completed" | "failed" | "interrupted",
    exit?: number,
  ) {
    const shell = shells.get(id);
    if (shell === undefined) return;
    if (shell.turn === undefined || shell.toolId === undefined || shell.tool === undefined) {
      const updatedAt = yield* DateTime.now;
      yield* emit({
        type: "turn_item.updated",
        driver,
        sessionScoped: true,
        turnItem: {
          id: idAllocator.derive.turnItemFromProviderItem({ driver, nativeItemId: id }),
          threadId: shell.state.providerThread.appThreadId ?? input.threadId,
          runId: shell.recoveredRunId ?? null,
          nodeId: null,
          providerThreadId: shell.state.providerThread.id,
          providerTurnId: null,
          nativeItemRef: ref(id),
          parentItemId: null,
          ordinal: 0,
          status,
          title: null,
          startedAt: shell.startedAt ?? updatedAt,
          completedAt: status === "running" ? null : updatedAt,
          updatedAt,
          type: "command_execution",
          input: shell.command,
          output: shell.output,
          ...(exit === undefined ? {} : { exitCode: exit }),
        },
      });
      shell.published = true;
      return;
    }
    shell.turn.tools.set(shell.toolId, shell.tool);
    yield* emitTool(shell.state, shell.turn, shell.toolId, status, {
      output: shell.output,
      nativeTaskId: id,
      metadata: { shellID: id, exit },
    });
    shell.turn.tools.delete(shell.toolId);
    shell.published = true;
  });

  const stopShell = Effect.fn("OpenCode2Adapter.stopShell")(function* (id: string) {
    const shell = shells.get(id);
    if (shell === undefined || !shell.running) return;
    yield* readShellOutput(id, true).pipe(Effect.ignore({ log: true }));
    shell.stopping = true;
    yield* clientCell.value.shell
      .remove({
        id: Shell.ID.make(id),
        location: { directory: shell.state.directory },
      })
      .pipe(
        Effect.timeout(INVENTORY_TIMEOUT),
        Effect.onError(() =>
          Effect.sync(() => {
            shell.stopping = false;
          }),
        ),
      );
    shell.stopping = false;
    shell.running = false;
    shell.state.stoppedChildren.add(id);
    yield* emitShell(id, "interrupted");
    shells.delete(id);
    shellInfo.delete(id);
    yield* syncRosterAncestors(shell.state);
  });

  const recoverShells = Effect.fn("OpenCode2Adapter.recoverShells")(
    function* (state: ThreadState) {
      if (compareSemverVersions(connectionCell.value.version, "2.2.1") < 0) return;
      const jobs =
        compareSemverVersions(connectionCell.value.version, "2.2.6") >= 0 &&
        connectionCell.value.shellJobs !== undefined
          ? yield* connectionCell.value.shellJobs(state.sessionId).pipe(Effect.option)
          : undefined;
      const data =
        jobs?._tag === "Some"
          ? jobs.value.data.map((job) => ({
              id: Shell.ID.make(job.shellID),
              command: job.command,
              metadata: { sessionID: job.sessionID },
            }))
          : (yield* clientCell.value.shell.list({ location: { directory: state.directory } })).data;
      for (const info of data) {
        const sessionId = stringField(info.metadata, "sessionID");
        const owner =
          sessionId === undefined
            ? undefined
            : (threads.get(sessionId) ??
              ownerOf(sessionId) ??
              (jobs?._tag === "Some" ? state : undefined));
        if (owner === undefined || !sessionsOf(state).includes(owner)) continue;
        if (!shells.has(info.id)) {
          if (state.active === undefined && !hasBackground(state)) {
            state.sessionScopedBackground = true;
            delete state.publishedBackgroundWork;
          }
          const target = requestTurn(owner.sessionId);
          shells.set(info.id, {
            state: owner,
            ...(target === undefined
              ? {
                  recoveredRunId:
                    owner.providerThread.lastRunOrdinal === null
                      ? null
                      : idAllocator.derive.run({
                          threadId: owner.providerThread.appThreadId ?? input.threadId,
                          ordinal: owner.providerThread.lastRunOrdinal,
                        }),
                }
              : {
                  turn: target.turn,
                  toolId: info.id,
                  tool: { name: "shell", input: { command: info.command } },
                }),
            command: info.command,
            running: true,
            output: "",
            cursor: 0,
          });
        }
      }
      for (const [id, shell] of shells) {
        if (!shell.running || !sessionsOf(state).includes(shell.state)) continue;
        yield* Effect.gen(function* () {
          const found = yield* clientCell.value.shell
            .get({ id: Shell.ID.make(id), location: { directory: shell.state.directory } })
            .pipe(
              Effect.timeout(INVENTORY_TIMEOUT),
              Effect.catchTags({ ShellNotFoundError: () => Effect.undefined }),
            );
          if (found === undefined) {
            shell.running = false;
            yield* emitShell(id, "interrupted");
            shells.delete(id);
            return;
          }
          const info = found.data;
          shell.startedAt = DateTime.makeUnsafe(info.time.started);
          yield* readShellOutput(id, info.status !== "running").pipe(
            Effect.ignore({ log: true }),
          );
          shell.running = info.status === "running";
          yield* emitShell(
            id,
            shell.running
              ? "running"
              : info.status === "killed"
                ? "interrupted"
                : info.exit === 0
                  ? "completed"
                  : "failed",
            info.exit,
          );
          if (!shell.running) shells.delete(id);
        }).pipe(
          Effect.catch((cause) =>
            Effect.logWarning("Could not recover an OpenCode shell.", cause).pipe(
              Effect.andThen(emitShell(id, "running")),
            ),
          ),
        );
      }
    },
    (effect, state) =>
      lock.withPermit(
        effect.pipe(
          Effect.timeout(INVENTORY_TIMEOUT),
          Effect.ensuring(
            Effect.gen(function* () {
              for (const [id, shell] of shells) {
                if (
                  shell.running &&
                  shell.published !== true &&
                  sessionsOf(state).includes(shell.state)
                )
                  yield* emitShell(id, "running");
              }
              yield* syncRosterAncestors(state);
            }),
          ),
        ),
      ),
  );
  return { fetchShellOutput, readShellOutput, emitShell, stopShell, recoverShells };
};

export type OpenCode2SessionShells = ReturnType<typeof makeOpenCode2SessionShells>;
