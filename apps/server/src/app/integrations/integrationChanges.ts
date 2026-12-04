import type { Integration } from "@mp-lb/simplcode-app";
import { ProviderId } from "@mp-lb/simplcode-sessions";
import { currentPlatform } from "@mp-lb/simplcode-system";
import * as Stream from "effect/Stream";
import { integrationDrivers } from "./integrationDrivers.ts";
import type { IntegrationEngine } from "./IntegrationEngine.ts";
import { toIntegration } from "./toIntegration.ts";

/** Every integration and how it stands, now and whenever a provider changes. */
export const integrationChanges = (
  engine: IntegrationEngine,
): Stream.Stream<ReadonlyArray<Integration>> =>
  engine.providerStates.pipe(
    Stream.map((stateOf) =>
      Object.values(integrationDrivers).map((driver) =>
        toIntegration(driver, stateOf(ProviderId.make(driver.id)), currentPlatform()),
      ),
    ),
  );
