import type { ProviderAuthState, ProviderInstanceId } from "@mp-lb/simplkode-contracts";
import {
  IntegrationFailed,
  openPage,
  type IntegrationContext,
} from "@mp-lb/simplkode-integration-core";
import type { ProviderId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import * as ProviderAuthService from "../../provider/ProviderAuthService.ts";
import { toInstanceId } from "../translate/providerIds.ts";

type Talk = Pick<IntegrationContext, "report" | "ask">;

const ended = (state: ProviderAuthState) =>
  state.phase === "succeeded" || state.phase === "failed" || state.phase === "cancelled";

const failed = (error: { readonly detail: string }) =>
  new IntegrationFailed({ message: error.detail });

/**
 * Sends a sign-in form's answers, asking the user for each field. A bad
 * answer (say, a mistyped code) is said and asked for again.
 */
const answerForm = (
  auth: ProviderAuthService.ProviderAuthService["Service"],
  instanceId: ProviderInstanceId,
  owner: string,
  state: ProviderAuthState,
  talk: Talk,
): Effect.Effect<void, IntegrationFailed> =>
  Effect.gen(function* () {
    if (state.interaction?.type !== "credentials" || state.flowId === null) return;
    const values: Record<string, string> = {};
    for (const field of state.interaction.fields)
      values[field.name] = yield* talk.ask({ label: field.label, secret: field.secret });
    const sent = yield* auth
      .respond(
        {
          instanceId,
          flowId: state.flowId,
          interactionId: state.interaction.id,
          response: { type: "credentials", values },
        },
        owner,
      )
      .pipe(Effect.result);
    if (sent._tag === "Failure") {
      yield* talk.report({ _tag: "progress", text: sent.failure.detail });
      return yield* answerForm(auth, instanceId, owner, state, talk);
    }
  });

/**
 * Signs in to provider `id` with the engine's own sign-in, for a provider
 * that has one (Antigravity): opens the sign-in page in the browser, asks
 * the user for anything it needs back (such as a code from that page), and
 * waits until it's signed in. Stopping it cancels the sign-in.
 */
export const signInProvider = (id: ProviderId, owner: string, talk: Talk) =>
  Effect.gen(function* () {
    const auth = yield* ProviderAuthService.ProviderAuthService;
    const instanceId = toInstanceId(id);
    const opened = new Set<string>();
    const answered = new Set<string>();
    let message: string | null = null;
    const started = yield* auth.start({ instanceId }, owner).pipe(Effect.mapError(failed));
    const last = yield* auth.subscribe({ instanceId }, owner).pipe(
      Stream.mapError(failed),
      Stream.filter((state) => state.flowId === started.flowId),
      Stream.tap((state) =>
        Effect.gen(function* () {
          if (state.message !== null && state.message !== message && !ended(state)) {
            message = state.message;
            yield* talk.report({ _tag: "progress", text: state.message });
          }
          if (state.authorizationUrl !== null && !opened.has(state.authorizationUrl)) {
            opened.add(state.authorizationUrl);
            yield* openPage(talk, state.authorizationUrl);
          }
          const interaction = state.interaction;
          if (interaction?.type === "credentials" && !answered.has(interaction.id)) {
            answered.add(interaction.id);
            yield* answerForm(auth, instanceId, owner, state, talk);
          }
        }),
      ),
      Stream.takeUntil(ended),
      Stream.runLast,
      Effect.onInterrupt(() =>
        started.flowId === null
          ? Effect.void
          : Effect.ignore(auth.cancel({ instanceId, flowId: started.flowId }, owner)),
      ),
    );
    const final = Option.getOrElse(last, () => started);
    if (final.phase !== "succeeded")
      return yield* new IntegrationFailed({
        message: final.message ?? "Sign-in didn't finish.",
      });
  }).pipe(Effect.asVoid);
