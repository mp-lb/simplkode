import type {
  ProviderDriverKind,
  ProviderSessionId,
} from "@mp-lb/simplcode-contracts";
import type * as DateTime from "effect/DateTime";
import { derive } from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import type { ProviderAdapterTurnInput } from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ReplyTurn } from "./ReplyTurn.ts";

/** A turn's reply, with ids derived from its attempt so a retry gets its own. */
export const makeReplyTurn = (input: {
  readonly driver: ProviderDriverKind;
  readonly providerSessionId: ProviderSessionId;
  readonly turn: ProviderAdapterTurnInput;
  readonly startedAt: DateTime.Utc;
}): ReplyTurn => {
  const nativeTurnId = `${input.turn.threadId}:${input.turn.attemptId}`;
  return {
    driver: input.driver,
    providerSessionId: input.providerSessionId,
    input: input.turn,
    providerTurnId: derive.providerTurn({ driver: input.driver, nativeTurnId }),
    nativeItemId: `${nativeTurnId}:reply`,
    startedAt: input.startedAt,
  };
};
