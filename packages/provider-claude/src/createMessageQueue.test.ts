import { describe, expect, it } from "vitest";
import { createMessageQueue } from "./createMessageQueue";

const collect = async <T>(iterable: AsyncIterable<T>) => {
  const values: T[] = [];
  for await (const value of iterable) values.push(value);
  return values;
};

describe("createMessageQueue", () => {
  it("yields values pushed before and after reading starts", async () => {
    const queue = createMessageQueue<number>();
    queue.push(1);
    const values = collect(queue.iterable);
    queue.push(2);
    queue.end();
    expect(await values).toEqual([1, 2]);
  });

  it("ignores values pushed after it ends", async () => {
    const queue = createMessageQueue<number>();
    queue.end();
    queue.push(1);
    expect(await collect(queue.iterable)).toEqual([]);
  });
});
