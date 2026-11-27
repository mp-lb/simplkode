import { strict as assert } from "node:assert";
import { test } from "node:test";
import { layerGraph } from "./layerGraph";

test("orders files leaves first", () => {
  const layers = layerGraph(
    new Map([
      ["app", ["service", "util"]],
      ["service", ["util"]],
      ["util", []],
    ]),
  );

  assert.deepEqual(layers, [["util"], ["service"], ["app"]]);
});

test("keeps an import cycle in one layer", () => {
  const layers = layerGraph(
    new Map([
      ["top", ["a"]],
      ["a", ["b"]],
      ["b", ["a", "leaf"]],
      ["leaf", []],
    ]),
  );

  assert.deepEqual(layers, [["leaf"], ["a", "b"], ["top"]]);
});
