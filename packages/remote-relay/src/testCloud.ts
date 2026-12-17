import type { CloudSettings } from "@mp-lb/simplkode-app";
import { MongoClient } from "mongodb";
import {
  type Cloud,
  mergePreferences,
  mergeRepos,
  mongoCloud,
} from "./cloud.ts";

/** Isolated backing store for the fleet harness, shared across relay restarts. */
export function testCloud(url?: string): {
  cloud: Cloud;
  close: () => Promise<void>;
} {
  if (url) {
    const client = new MongoClient(url);
    const db = client.db("test_" + crypto.randomUUID());
    return {
      cloud: mongoCloud(db),
      close: async () => {
        try {
          await db.dropDatabase();
        } finally {
          await client.close();
        }
      },
    };
  }

  const accounts = new Map<string, CloudSettings>();
  return {
    cloud: {
      ready: async () => {},
      remember: async () => [],
      async sync(user, data) {
        const previous = accounts.get(user);

        const next = {
          preferences: mergePreferences(
            previous?.preferences ?? {},
            data.preferences,
          ),
          repos: mergeRepos(previous?.repos ?? [], data.repos),
        };

        accounts.set(user, next);
        return next;
      },
    },
    close: async () => {},
  };
}
