import { MongoClient } from "mongodb";
import { expect, it } from "vitest";
import { mongoCloud } from "./cloud.ts";
import { startRelay } from "./startRelay.ts";

const url = process.env.TEST_MONGODB_URL;
it.skipIf(!url)(
  "isolates accounts, remembers clients and merges concurrent offline edits",
  async () => {
    const client = new MongoClient(url!);
    const db = client.db("test_" + crypto.randomUUID());
    const cloud = mongoCloud(db);

    const relay = await startRelay({
      cloud,
      verifyToken: async (token) => (token === "bad" ? null : token),
    });

    const endpoint = relay.url.replace("ws:", "http:") + "/v1/settings";

    const post = (
      user: string,
      preferences: unknown = {},
      repos: unknown = [],
    ) =>
      fetch(endpoint, {
        method: "POST",
        headers: { authorization: "Bearer " + user },
        body: JSON.stringify({ user: "bob", preferences, repos }),
      });

    try {
      await cloud.ready();
      expect((await post("bad")).status).toBe(401);
      expect((await post("ada", { pinnedTags: 1 })).status).toBe(400);
      const pinnedTags = { value: ["test"], changedAt: 12 };
      const organizerInstructions = { value: "short", changedAt: 11 };

      const repo = {
        slug: "test",
        changedAt: 10,
        value: {
          remote: "ada/test",
          emoji: "",
          description: "",
          tags: [],
          pinned: true,
        },
      };

      const writes = await Promise.all([
        post("ada", { pinnedTags }, [
          {
            ...repo,
            value: {
              ...repo.value,
              localPath: "/home",
              setupCommand: "private",
            },
          },
        ]),
        post("ada", { organizerInstructions }),
      ]);

      expect(writes.map((r) => r.status)).toEqual([200, 200]);
      expect(
        await (
          await post("ada", { pinnedTags: { value: [], changedAt: 5 } })
        ).json(),
      ).toEqual({
        preferences: { pinnedTags, organizerInstructions },
        repos: [repo],
      });

      const deletion = { slug: "test", changedAt: 20, value: null };
      await post("ada", {}, [deletion]);
      expect((await (await post("ada", {}, [repo])).json()).repos).toEqual([
        deletion,
      ]);

      expect(await (await post("bob")).json()).toEqual({
        preferences: {},
        repos: [],
      });

      const phone = { id: "a", name: "Phone", key: "public", serves: false };
      await cloud.remember("ada", phone, 50);

      const devices = await mongoCloud(db).remember(
        "ada",
        { ...phone, id: "b", serves: true },
        50,
      );

      expect(devices.map((d) => d.device.serves)).toEqual([true, false]);
    } finally {
      await relay.stop();
      await db.dropDatabase();
      await client.close();
    }
  },
);
