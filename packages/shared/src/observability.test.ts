import { assert, describe, expect, it } from "@effect/vitest";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";

import {
  causeErrorTag,
  compactTraceAttributes,
  errorTag,
  OtlpHeadersFromString,
  truncateTraceAttributes,
} from "./observability.ts";

describe("errorTag", () => {
  it("reports structural tags without retaining arbitrary values", () => {
    assert.equal(errorTag({ _tag: "AcpRequestError" }), "AcpRequestError");
    assert.equal(errorTag(new TypeError("secret-token-value")), "TypeError");
    assert.equal(errorTag({ _tag: "secret token value" }), "TaggedError");
  });
});

describe("causeErrorTag", () => {
  it("reports the tagged failure value instead of the Cause reason wrapper", () => {
    assert.equal(
      causeErrorTag(Cause.fail({ _tag: "ServerAuthInvalidCredentialError" })),
      "ServerAuthInvalidCredentialError",
    );
  });
});

const TraceRecordLine = Schema.Struct({
  name: Schema.String,
  spanId: Schema.String,
  parentSpanId: Schema.optional(Schema.String),
  attributes: Schema.Record(Schema.String, Schema.Unknown),
  events: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      attributes: Schema.Record(Schema.String, Schema.Unknown),
    }),
  ),
  exit: Schema.optional(
    Schema.Struct({
      _tag: Schema.String,
    }),
  ),
});

const decodeTraceRecordLine = Schema.decodeUnknownSync(Schema.fromJsonString(TraceRecordLine));

const readTraceRecords = Effect.fn("readTraceRecords")(function* (tracePath: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  return (yield* fileSystem.readFileString(tracePath))
    .trim()
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => decodeTraceRecordLine(line));
});

const nodeServicesIt = it.layer(NodeServices.layer);

describe("truncateTraceAttributes", () => {
  it("clamps oversized strings at any depth without mutating the input", () => {
    const stack = "s".repeat(2_000);
    const attributes = {
      "db.query.text": "q".repeat(2_000),
      short: "ok",
      error: { name: "Error", stack, nested: ["a".repeat(2_000)] },
    };
    const truncated = truncateTraceAttributes(attributes);

    assert.equal((truncated["db.query.text"] as string).length, 200 + "…[truncated]".length);
    assert.equal(truncated["short"], "ok");
    const error = truncated["error"] as { stack: string; nested: Array<string> };
    assert.equal(error.stack.length, 500 + "…[truncated]".length);
    assert.equal(error.nested[0]?.length, 500 + "…[truncated]".length);
    assert.equal(attributes.error.stack, stack);
  });

  it.each([
    ["a pair straddling the limit", "q".repeat(199)],
    ["a pair ending at the limit", `${"q".repeat(198)}😀`],
  ])("never splits a surrogate pair with %s", (_, head) => {
    const nestedHead = `${"n".repeat(300)}${head}`;
    const truncated = truncateTraceAttributes({
      "db.query.text": `${head}😀${"x".repeat(1_000)}`,
      error: { stack: `${nestedHead}😀${"x".repeat(1_000)}` },
    });

    const query = truncated["db.query.text"] as string;
    const stack = (truncated["error"] as { stack: string }).stack;
    assert.equal(query, `${head}…[truncated]`);
    assert.equal(stack, `${nestedHead}…[truncated]`);
    assert.isTrue(query.isWellFormed());
    assert.isTrue(stack.isWellFormed());
  });
});

describe("observability", () => {

  it("normalizes circular arrays, maps, and sets without recursing forever", () => {
    const array: Array<unknown> = ["alpha"];
    array.push(array);

    const map = new Map<string, unknown>();
    map.set("self", map);

    const set = new Set<unknown>();
    set.add(set);

    assert.deepStrictEqual(
      compactTraceAttributes({
        array,
        map,
        set,
      }),
      {
        array: ["alpha", "[Circular]"],
        map: { self: "[Circular]" },
        set: ["[Circular]"],
      },
    );
  });

  it("keeps an object that appears twice without marking it circular", () => {
    const shared = { cwd: "/repo" };
    const sharedMap = new Map([["cwd", "/repo"]]);
    const sharedSet = new Set(["/repo"]);

    assert.deepStrictEqual(
      compactTraceAttributes({
        ctx: { first: shared, second: shared },
        list: [shared, shared],
        maps: [sharedMap, sharedMap],
        sets: [sharedSet, sharedSet],
      }),
      {
        ctx: { first: { cwd: "/repo" }, second: { cwd: "/repo" } },
        list: [{ cwd: "/repo" }, { cwd: "/repo" }],
        maps: [{ cwd: "/repo" }, { cwd: "/repo" }],
        sets: [["/repo"], ["/repo"]],
      },
    );
  });

  it("caps shared references that would expand exponentially", () => {
    let graph: Record<string, unknown> = { cwd: "/repo" };
    for (let depth = 0; depth < 20; depth++) {
      graph = { left: graph, right: graph };
    }

    const serialized = JSON.stringify(compactTraceAttributes({ graph }));

    assert.include(serialized, '"[Truncated]"');
    assert.isBelow(serialized.length, 1_000_000);
  });

  nodeServicesIt("node services", (it) => {
  });
});

describe("OtlpHeadersFromString", () => {
  const decode = Schema.decodeUnknownSync(OtlpHeadersFromString);

  it.each([
    {
      name: "decodes percent-encoded values",
      input: "authorization=Basic%20abc%3D%3D,x-tenant=t3",
      expected: { authorization: "Basic abc==", "x-tenant": "t3" },
    },
    {
      name: "ignores whitespace around separators",
      input: "authorization=Basic%20abc%3D%3D, x-tenant = t3 ,",
      expected: { authorization: "Basic abc==", "x-tenant": "t3" },
    },
    {
      name: "keeps literal equals signs inside a value",
      input: "authorization=Bearer abc==",
      expected: { authorization: "Bearer abc==" },
    },
    {
      name: "keeps an empty value",
      input: "x-empty=",
      expected: { "x-empty": "" },
    },
  ])("$name", ({ input, expected }) => {
    expect(decode(input)).toEqual(expected);
  });

  it.each([
    { name: "rejects a pair without a separator", input: "authorization" },
    { name: "rejects a pair without a key", input: "=value" },
    { name: "rejects a malformed percent-encoding", input: "authorization=%E0" },
  ])("$name", ({ input }) => {
    expect(() => decode(input)).toThrow();
  });
});
