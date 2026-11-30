import { issueAssetUrl } from "../../assets/AssetAccess.ts";

/** A signed, expiring URL for an image or video on this machine, by absolute path. */
export const fileUrl = (path: string) =>
  issueAssetUrl({ resource: { _tag: "media-file", path } });
