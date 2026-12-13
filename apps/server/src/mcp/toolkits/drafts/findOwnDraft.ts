import { draftRef, type Draft } from "@mp-lb/simplkode-app";
import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { DraftsStore } from "../../../app/makeDrafts.ts";

const PREFIX = "draft:";

const withoutPrefix = (id: string) =>
  id.startsWith(PREFIX) ? id.slice(PREFIX.length) : id;

/**
 * The draft an agent named, by its id or short ref, among the drafts its
 * own chat created. Any other draft, the user's or another chat's, is
 * treated as if it didn't exist.
 */
export const findOwnDraft = (
  drafts: Pick<DraftsStore, "current">,
  caller: SessionId,
  given: string,
): Effect.Effect<Draft, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const wanted = withoutPrefix(given.trim()).toLowerCase();
    const own = (yield* drafts.current).filter(
      (draft) => draft.createdBy === caller,
    );
    const byId = own.find((draft) => withoutPrefix(draft.id) === wanted);
    if (byId) return byId;

    const byRef = own.filter((draft) => draftRef(draft.id) === wanted);
    if (byRef.length === 1) return byRef[0]!;
    if (byRef.length > 1) {
      return yield* new OrchestratorMcpFailure({
        code: "invalid_request",
        message: `Ref "${given}" matches more than one of this chat's drafts. Use the full draftId.`,
      });
    }
    return yield* new OrchestratorMcpFailure({
      code: "invalid_request",
      message: `No draft "${given}" created by this chat. A chat can only change or delete the drafts it created, by the draftId or ref create_draft returned; it may also have been launched or deleted.`,
    });
  });
