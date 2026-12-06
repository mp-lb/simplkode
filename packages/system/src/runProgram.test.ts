import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { runProgram } from "./runProgram.ts";

const run = (args: ReadonlyArray<string>, executable = process.execPath) =>
  Effect.runPromise(
    Effect.result(runProgram(executable, args, { cwd: process.cwd() })),
  );

describe("runProgram", () => {
  it("gives a program's output and exit code", async () => {
    const result = await run(["-e", "process.stdout.write('hi')"]);
    expect(result).toMatchObject({
      _tag: "Success",
      success: { exitCode: 0, stdout: "hi" },
    });
  });

  it("treats a non-zero exit as a result, not an error", async () => {
    const result = await run([
      "-e",
      "process.stderr.write('nope'); process.exit(3)",
    ]);

    expect(result).toMatchObject({
      _tag: "Success",
      success: { exitCode: 3, stderr: "nope" },
    });
  });

  it("fails as not_found for a missing program", async () => {
    const result = await run([], "simplcode-no-such-program");
    expect(result).toMatchObject({
      _tag: "Failure",
      failure: { reason: "not_found" },
    });
  });
});
