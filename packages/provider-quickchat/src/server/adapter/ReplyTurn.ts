import type {
  ProviderDriverKind,
  ProviderSessionId,
  ProviderTurnId,
} from "@mp-lb/simplcode-contracts";
import type * as DateTime from "effect/DateTime";
import type { ProviderAdapterTurnInput } from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";

/** One turn's reply, as its events name it. */
export interface ReplyTurn {
  readonly driver: ProviderDriverKind;
  readonly providerSessionId: ProviderSessionId;
  readonly input: ProviderAdapterTurnInput;
  readonly providerTurnId: ProviderTurnId;
  /** The reply's own id within the turn, which its message, node and item are derived from. */
  readonly nativeItemId: string;
  readonly startedAt: DateTime.Utc;
}
