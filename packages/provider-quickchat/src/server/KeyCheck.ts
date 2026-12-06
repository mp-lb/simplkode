import type { ApiModel } from "../api/ApiModel.ts";

/** What the last look at an instance's key found. */
export type KeyCheck =
  | { readonly type: "pending" }
  | { readonly type: "no_key" }
  | { readonly type: "ready"; readonly models: ReadonlyArray<ApiModel> }
  | {
      readonly type: "failed";
      readonly keyRejected: boolean;
      readonly message: string;
    };
