import { DEFAULT_REPOS_FOLDER } from "@mp-lb/simplcode-app"
import { FolderSetting } from "./FolderSetting"

export function ReposSettings() {
  return (
    <div className="divide-y">
      <FolderSetting
        setting="reposFolder"
        label="Repos folder"
        description="Where your repos live; ~ is your home folder. New repos go in <folder>/<slug>."
        placeholder={DEFAULT_REPOS_FOLDER}
      />
      <FolderSetting
        setting="worktreesFolder"
        label="Worktrees folder"
        description="Where Simplcode keeps worktrees, as <folder>/<repo>/<name>."
        placeholder="~/Documents/Simplcode/worktrees"
      />
    </div>
  )
}
