import * as Effect from "effect/Effect";
import { describe, expect, it } from "vite-plus/test";
import { refusePlanCommand } from "./refusePlanCommand.ts";

const outcome = (text: string) =>
  Effect.runSync(
    refusePlanCommand({ text, attachments: [] }).pipe(
      Effect.as("sent"),
      Effect.catch((error) => Effect.succeed(error.reason)),
    ),
  );

describe("refusePlanCommand", () => {
  it("refuses the /plan command, with or without text after it", () => {
    expect(outcome("/plan")).toBe("rejected");
    expect(outcome("  /plan add a login page")).toBe("rejected");
    expect(outcome("/PLAN\nsomething")).toBe("rejected");
  });

  it("sends other prompts, including other commands and words starting with plan", () => {
    expect(outcome("plan the login page")).toBe("sent");
    expect(outcome("/planner")).toBe("sent");
    expect(outcome("/compact")).toBe("sent");
    expect(outcome("write a /plan file")).toBe("sent");
  });
});
