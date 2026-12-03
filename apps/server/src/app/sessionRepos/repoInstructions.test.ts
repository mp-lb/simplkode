import { describe, expect, it } from "vitest";
import { repoInstructions } from "./repoInstructions.ts";

describe("repoInstructions", () => {
  it("says where to work on each repo", () => {
    const text = repoInstructions([
      {
        slug: "app",
        remoteUrl: "https://github.com/acme/app",
        checkout: "/home/me/Work/app",
        worktree: { path: "/data/worktrees/app/wt-1", branch: "wt-1" },
      },
      {
        slug: "docs",
        remoteUrl: "https://github.com/acme/docs",
        checkout: "/home/me/Work/docs",
        worktree: null,
      },
    ]);

    expect(text).toContain("work on these repos");
    expect(text).toContain(
      "work in `/data/worktrees/app/wt-1`, a Git worktree on its own branch `wt-1`",
    );
    expect(text).toContain(
      "main checkout is `/home/me/Work/app`; leave it alone",
    );
    expect(text).toContain(
      "work in `/home/me/Work/docs`, the repo's own checkout",
    );
  });

  it("names a plain folder without a remote", () => {
    const text = repoInstructions([
      {
        slug: "notes",
        remoteUrl: null,
        checkout: "/home/me/notes",
        worktree: null,
      },
    ]);

    expect(text).toContain(
      "- **notes**: work in `/home/me/notes`, a plain folder.",
    );
  });
});
