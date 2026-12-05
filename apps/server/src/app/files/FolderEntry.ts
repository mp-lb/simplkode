/** One file or directory entry inside a folder, with a forward-slash relative path. */
export type FolderEntry = {
  readonly path: string;
  readonly kind: "file" | "directory";
};
