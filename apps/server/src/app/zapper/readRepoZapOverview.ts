import type { RepoId, ZapperRepoOverview, ZapperTask, ZapperTaskParam } from "@mp-lb/simplkode-app";
import { LinksCommand, StatusCommand, Zapper } from "@mp-lb/zapper-sdk";
import * as Effect from "effect/Effect";

const toTaskParam = (param: {
  readonly name: string;
  readonly desc?: string | undefined;
  readonly required?: boolean | undefined;
  readonly default?: string | undefined;
}): ZapperTaskParam => ({
  name: param.name,
  ...(param.desc !== undefined ? { desc: param.desc } : {}),
  ...(param.required !== undefined ? { required: param.required } : {}),
  ...(param.default !== undefined ? { default: param.default } : {}),
});

const toTask = (task: {
  readonly name: string;
  readonly desc?: string | undefined;
  readonly params?:
    | ReadonlyArray<{
        readonly name: string;
        readonly desc?: string | undefined;
        readonly required?: boolean | undefined;
        readonly default?: string | undefined;
      }>
    | undefined;
}): ZapperTask => ({
  name: task.name,
  ...(task.desc !== undefined ? { desc: task.desc } : {}),
  ...(task.params !== undefined
    ? { params: task.params.map(toTaskParam) }
    : {}),
});

/** Reads Zapper service status, links and tasks for one repo folder. */
export const readRepoZapOverview = (input: {
  readonly repoId: RepoId;
  readonly slug: string;
  readonly worktree: boolean;
  readonly folder: string;
}): Effect.Effect<ZapperRepoOverview> =>
  Effect.promise(async () => {
    try {
      const zapper = new Zapper();
      await zapper.loadConfig(input.folder, {
        __command: "status",
        __skipSystemRegistryTouch: true,
      });

      const status = await new StatusCommand().execute({
        zapper,
        options: {},
      });
      if (status.kind !== "status")
        throw new Error("Unexpected Zapper status result.");

      const links = await new LinksCommand().execute({
        zapper,
        options: {},
      });
      if (links.kind !== "links.list")
        throw new Error("Unexpected Zapper links result.");

      return {
        repoId: input.repoId,
        slug: input.slug,
        worktree: input.worktree,
        services: [
          ...status.statusResult.native,
          ...status.statusResult.docker,
        ].map(({ service, status: serviceStatus, type }) => ({
          service,
          status: serviceStatus,
          type,
        })),
        links: links.links.map(({ name, url, isHomepage }) => ({
          name,
          url,
          isHomepage,
        })),
        tasks: (zapper.getContext()?.tasks ?? []).map(toTask),
        error: null,
      };
    } catch (cause) {
      return {
        repoId: input.repoId,
        slug: input.slug,
        worktree: input.worktree,
        services: [],
        links: [],
        tasks: [],
        error:
          cause instanceof Error
            ? cause.message
            : "Could not read Zapper status.",
      };
    }
  });
