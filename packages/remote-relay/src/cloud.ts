import { CloudSettings, type SyncedSettings } from "@mp-lb/simplkode-app";
import type { Device } from "@mp-lb/simplkode-remote-protocol";
import * as Schema from "effect/Schema";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Db } from "mongodb";
import type { TokenVerifier } from "./TokenVerifier.ts";

type Client = { device: Device; lastSeen: number };
export interface Cloud {
  ready: () => Promise<void>;
  sync: (user: string, input: CloudSettings) => Promise<CloudSettings>;
  remember: (
    user: string,
    device: Device,
    limit: number,
  ) => Promise<ReadonlyArray<Client>>;
}

const newest = <T extends { changedAt: number }>(
  a: T | undefined,
  b: T | undefined,
) => (!a || (b && b.changedAt > a.changedAt) ? b : a);

export const mergePreferences = (
  a: SyncedSettings,
  b: SyncedSettings,
): SyncedSettings => ({
  ...a,
  pinnedTags: newest(a.pinnedTags, b.pinnedTags),
  organizerInstructions: newest(
    a.organizerInstructions,
    b.organizerInstructions,
  ),
  integrations: newest(a.integrations, b.integrations),
});

export const mergeRepos = (
  a: CloudSettings["repos"],
  b: CloudSettings["repos"],
) => {
  const repos = new Map(a.map((repo) => [repo.slug.toLowerCase(), repo]));

  for (const repo of b) {
    const key = repo.slug.toLowerCase();
    if ((repos.get(key)?.changedAt ?? 0) < repo.changedAt) repos.set(key, repo);
  }

  return [...repos.values()];
};

const maxBytes = 2 * 1024 * 1024;
class TooLarge extends Error {}

// One document per account per collection. Compare revisions so a simultaneous
// save on another instance can't clobber an edit. Retrying either half is safe.
export function mongoCloud(db: Db): Cloud {
  async function update<T>(
    name: string,
    user: string,
    initial: T,
    merge: (current: T) => T,
  ) {
    const collection = db.collection<{
      _id: string;
      revision: number;
      value: T;
    }>(name, { ignoreUndefined: true });

    for (let attempt = 0; attempt < 8; attempt++) {
      const current = await collection.findOne({ _id: user });
      const value = merge(current?.value ?? initial);
      const encoded = JSON.stringify(value);
      if (current && encoded === JSON.stringify(current.value)) return value;
      if (Buffer.byteLength(encoded) > maxBytes) throw new TooLarge();
      const revision = current?.revision ?? 0;

      try {
        const result = await collection.replaceOne(
          { _id: user, revision },
          { revision: revision + 1, value },
          { upsert: !current },
        );

        if (result.matchedCount || result.upsertedCount) return value;
      } catch (error) {
        if (
          !(error instanceof Error && "code" in error && error.code === 11000)
        )
          throw error;
      }
    }

    throw new Error("Concurrent account writes");
  }

  return {
    async ready() {
      await db
        .collection<{ _id: string }>("preferences")
        .findOne({ _id: "" }, { projection: { _id: 1 } });
    },
    async sync(user, input) {
      const repos = await update<CloudSettings["repos"]>(
        "repos",
        user,
        [],
        (current) => {
          const merged = mergeRepos(current, input.repos);
          if (merged.length > 5000) throw new TooLarge();
          return merged;
        },
      );

      const preferences = await update<SyncedSettings>(
        "preferences",
        user,
        {},
        (current) => mergePreferences(current, input.preferences),
      );

      return { preferences, repos };
    },
    remember: (user, device, limit) =>
      update<Client[]>("clients", user, [], (current) =>
        [
          { device, lastSeen: Date.now() },
          ...current.filter((entry) => entry.device.id !== device.id),
        ].slice(0, limit),
      ),
  };
}

export async function syncRequest(
  request: IncomingMessage,
  response: ServerResponse,
  verify: TokenVerifier,
  cloud?: Cloud,
) {
  response.setHeader("cache-control", "no-store");

  const end = (status: number) => {
    response.writeHead(status).end();
  };

  if (request.method !== "POST") return end(405);
  const token = request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return end(401);

  try {
    const user = await verify(token);
    if (!user) return end(401);
    if (!cloud) return end(503);
    const chunks: Buffer[] = [];
    let bytes = 0;

    for await (const chunk of request) {
      bytes += chunk.length;
      if (bytes > maxBytes) return end(413);
      chunks.push(chunk);
    }

    const decoded = Schema.decodeUnknownOption(
      Schema.fromJsonString(CloudSettings),
    )(Buffer.concat(chunks).toString());

    if (decoded._tag === "None") return end(400);
    const data = await cloud.sync(user, decoded.value);
    response
      .writeHead(200, { "content-type": "application/json" })
      .end(JSON.stringify(data));
  } catch (error) {
    end(error instanceof TooLarge ? 413 : 503);
  }
}
