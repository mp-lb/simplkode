import {
  repoTypeTraits,
  type Repo,
  type SessionRepo,
} from "@mp-lb/simplcode-app"
import { useSetAtom } from "jotai"
import { Folder, Folders, Globe, ListFilter } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { getDesktop } from "../../getDesktop"
import { displayRemoteUrl } from "../../repos/displayRemoteUrl"
import { RepoDetail } from "../../repos/RepoDetail"
import { filterByTag } from "../sidebar/tagFilter"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { WorktreeBranch } from "./WorktreeBranch"

/**
 * A chat's repo in a popover opened by clicking `children` (its chip):
 * its type, whether the chat works in a worktree of it (and on which
 * branch) or in its checkout, its folders (opening in the file manager)
 * and its remote (opening in the browser), and a button to filter chats by
 * it, since a repo's slug counts as a tag.
 */
export function RepoPopover({
  repo,
  link,
  children,
}: {
  repo: Repo
  link: SessionRepo
  /** Its chip. */
  children: ReactNode
}) {
  const setTagFilter = useSetAtom(tagFilterAtom)
  const openFolder = (path: string) => void getDesktop()?.folders.open(path)

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button type="button" className="flex cursor-pointer items-center" />
        }
      >
        {children}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium">{repo.slug}</span>
          <span className="shrink-0 text-muted-foreground">
            {repoTypeTraits[repo.type].label}
          </span>
        </div>
        <p className="text-muted-foreground">
          {link.worktree === null ? (
            "In its checkout"
          ) : (
            <>
              In a worktree
              <WorktreeBranch repoId={repo.id} path={link.worktree} />
            </>
          )}
        </p>
        <ul aria-label={`About ${repo.slug}`} className="flex flex-col gap-1">
          {link.worktree !== null ? (
            <RepoDetail
              icon={Folders}
              text={link.worktree}
              title="Open worktree folder"
              copyText={link.worktree}
              copyLabel="Copy path"
              onOpen={() => openFolder(link.worktree!)}
            />
          ) : null}
          <RepoDetail
            icon={Folder}
            text={repo.localPath}
            title="Open checkout folder"
            copyText={repo.localPath}
            copyLabel="Copy path"
            onOpen={() => openFolder(repo.localPath)}
          />
          {repo.remoteUrl !== null ? (
            <RepoDetail
              icon={Globe}
              text={displayRemoteUrl(repo.remoteUrl)}
              title="Open in browser"
              copyText={repo.remoteUrl}
              copyLabel="Copy URL"
              href={repo.remoteUrl}
            />
          ) : null}
        </ul>
        <Button
          size="xs"
          variant="outline"
          className="self-start"
          onClick={() =>
            setTagFilter((current) => ({
              ...current,
              ...filterByTag(current, repo.slug),
            }))
          }
        >
          <ListFilter />
          Filter chats by {repo.slug}
        </Button>
      </PopoverContent>
    </Popover>
  )
}
