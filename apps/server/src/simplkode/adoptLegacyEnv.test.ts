import { describe, expect, it } from "vitest";
import { adoptLegacyEnv } from "./adoptLegacyEnv.ts";

describe("adoptLegacyEnv", () => {
  it("gives a variable named before the rename its current name", () => {
    const env: NodeJS.ProcessEnv = {
      SIMPLCODE_PORT: "4000",
      VITE_SIMPLCODE_DEV_AUTH_TOKEN: "token",
    };

    adoptLegacyEnv(env);

    expect(env.SIMPLKODE_PORT).toBe("4000");
    expect(env.VITE_SIMPLKODE_DEV_AUTH_TOKEN).toBe("token");
  });

  it("leaves a variable set under its current name alone", () => {
    const env: NodeJS.ProcessEnv = {
      SIMPLCODE_HOME: "/old",
      SIMPLKODE_HOME: "/new",
    };

    adoptLegacyEnv(env);

    expect(env.SIMPLKODE_HOME).toBe("/new");
  });

  it("ignores other variables, including internal markers", () => {
    const env: NodeJS.ProcessEnv = {
      __SIMPLCODE_ENV_PATH_START__: "x",
      PATH: "/bin",
    };

    adoptLegacyEnv(env);

    expect(env).toEqual({ __SIMPLCODE_ENV_PATH_START__: "x", PATH: "/bin" });
  });
});
