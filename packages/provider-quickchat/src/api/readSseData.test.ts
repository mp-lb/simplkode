import { describe, expect, it } from "vitest";
import { readSseData } from "./readSseData.ts";

const bodyOf = (...chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks)
        controller.enqueue(new TextEncoder().encode(chunk));
      controller.close();
    },
  });

const collect = async (body: ReadableStream<Uint8Array>) => {
  const out: string[] = [];
  for await (const data of readSseData(body)) out.push(data);
  return out;
};

describe("readSseData", () => {
  it("gives each event's data, across chunk boundaries", async () => {
    expect(
      await collect(
        bodyOf('data: {"a":', "1}\n\n: comment\n\ndata: [DONE]\r\n\r\n"),
      ),
    ).toEqual(['{"a":1}', "[DONE]"]);
  });

  it("joins multi-line data and keeps a last event with no blank line", async () => {
    expect(
      await collect(bodyOf("event: x\ndata: one\ndata: two\n\ndata: end")),
    ).toEqual(["one\ntwo", "end"]);
  });
});
