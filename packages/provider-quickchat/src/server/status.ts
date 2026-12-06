import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { ProviderDriverKind } from "@mp-lb/simplcode-contracts";
import { makeManagedServerProvider } from "@mp-lb/simplcode-provider-core/server/managedProvider";
import type { ModelApi } from "../api/ModelApi.ts";
import type { ApiKeyStore } from "./apiKeyStore.ts";
import { checkKey } from "./checkKey.ts";
import type { KeyCheck } from "./KeyCheck.ts";
import type { QuickChatSettings } from "./settings.ts";
import { toSnapshot } from "./toSnapshot.ts";

/**
 * A quick chat provider's status. It's checked when the server is ready and
 * whenever asked (such as after a key is saved or removed), never on a timer:
 * a check is a call to the provider's API.
 */
export const makeQuickChatStatus = Effect.fn("QuickChat.makeStatus")(
  function* (input: {
    readonly api: ModelApi;
    readonly instanceId: string;
    readonly settings: QuickChatSettings;
    readonly keys: ApiKeyStore;
  }) {
    const { api, instanceId, settings, keys } = input;

    const snapshotOf = (check: KeyCheck) =>
      DateTime.now.pipe(
        Effect.map((now) =>
          toSnapshot({
            driverKind: api.id,
            instanceId,
            name: api.name,
            enabled: settings.enabled,
            checkedAt: DateTime.formatIso(now),
            check,
          }),
        ),
      );

    return yield* makeManagedServerProvider<QuickChatSettings>({
      resolveMaintenance: () =>
        Effect.succeed({
          provider: ProviderDriverKind.make(api.id),
          packageName: null,
          update: null,
          latestVersion: null,
        }),
      getSettings: Effect.succeed(settings),
      streamSettings: Stream.never,
      haveSettingsChanged: () => false,
      initialSnapshot: () => snapshotOf({ type: "pending" }),
      checkProvider: settings.enabled
        ? Effect.flatMap(checkKey(api, keys), snapshotOf)
        : snapshotOf({ type: "no_key" }),
      refreshOnInterval: false,
    });
  },
);

export type QuickChatStatus = Effect.Success<
  ReturnType<typeof makeQuickChatStatus>
>;
