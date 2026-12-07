import { ZapperError, type ZapperAction } from "@mp-lb/simplkode-app";
import {
  DownCommand,
  RestartCommand,
  TaskCommand,
  UpCommand,
  Zapper,
} from "@mp-lb/zapper-sdk";
import * as Effect from "effect/Effect";

/** Runs a Zapper `up`, `down`, `restart` or `task` command in `folder`. */
export const runZapperCommand = (input: {
  readonly folder: string;
  readonly action: ZapperAction;
  readonly target?: string;
  readonly params?: Readonly<Record<string, string>>;
}): Effect.Effect<void, ZapperError> =>
  Effect.tryPromise({
    try: async () => {
      const zapper = new Zapper();
      await zapper.loadConfig(input.folder, { __command: input.action });
      const context = zapper.getContext();
      if (!context) {
        throw new ZapperError({
          reason: "failed",
          message: "Zapper context is unavailable.",
        });
      }

      if (input.action === "task") {
        const task = context.tasks.find((item) => item.name === input.target);
        if (!task) {
          throw new ZapperError({
            reason: "invalid",
            message: "Unknown Zapper task.",
          });
        }
        const params = { ...(input.params ?? {}) };
        if (
          Object.keys(params).some(
            (name) => !task.params?.some((param) => param.name === name),
          )
        ) {
          throw new ZapperError({
            reason: "invalid",
            message: "Invalid task parameters.",
          });
        }
        await new TaskCommand().execute({
          zapper,
          service: task.name,
          taskParams: { named: params, rest: [] },
          options: { interactive: false },
        });
        return;
      }

      if (
        input.target !== undefined &&
        ![...context.processes, ...context.containers].some(
          (item) => item.name === input.target,
        )
      ) {
        throw new ZapperError({
          reason: "invalid",
          message: "Unknown Zapper service.",
        });
      }

      const command =
        input.action === "up"
          ? new UpCommand()
          : input.action === "down"
            ? new DownCommand()
            : new RestartCommand();

      await command.execute({
        zapper,
        ...(input.target !== undefined ? { service: input.target } : {}),
        options: {},
      });
    },
    catch: (cause) =>
      cause instanceof ZapperError
        ? cause
        : new ZapperError({
            reason: "failed",
            message:
              cause instanceof Error
                ? cause.message
                : "Zapper command failed.",
          }),
  });
