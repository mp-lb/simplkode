import { useState } from "react"
import { repoTypeTraits } from "@mp-lb/simplcode-app"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useRepos } from "../../repos/useRepos"
import type { DraftSetup } from "../draftSetup/DraftSetup"
import { DraftSection } from "../draftSetup/DraftSection"
import { RepoChip } from "../repos/RepoChip"
import { TagChip } from "../tags/TagChip"

/**
 * Asks to confirm a new chat's label, repos and tags before it's kicked
 * off, as the organizer may have picked them. The label can be edited
 * here, and must be given: it's the one thing a chat needs. Back returns
 * to the draft to change the rest.
 */
export function KickoffConfirmDialog({
  setup,
  onConfirm,
  onCancel,
}: {
  setup: DraftSetup
  onConfirm: (label: string) => void
  onCancel: () => void
}) {
  const repos = useRepos()
  const [label, setLabel] = useState(setup.label ?? "")

  const picked = setup.repoIds.flatMap(
    (id) => repos.find((repo) => repo.id === id) ?? []
  )

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
    >
      <DialogContent size="sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (label.trim()) onConfirm(label.trim())
          }}
        >
          <DialogHeader>
            <DialogTitle>Kick off this agent?</DialogTitle>
            <DialogDescription>
              Check its label, repos and tags. They're fixed once it starts.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kickoff-label">Label</Label>
            <Input
              id="kickoff-label"
              autoFocus
              placeholder="Name this agent"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </div>
          <DraftSection
            title="Repos"
            empty="No repos"
            isEmpty={picked.length === 0}
          >
            {picked.map((repo) => (
              <RepoChip
                key={repo.id}
                slug={repo.slug}
                worktree={
                  setup.worktrees && repoTypeTraits[repo.type].worktrees
                }
              />
            ))}
          </DraftSection>
          <DraftSection
            title="Tags"
            empty="No tags"
            isEmpty={setup.tags.length === 0}
          >
            {setup.tags.map((tag) => (
              <TagChip key={tag} tag={tag} />
            ))}
          </DraftSection>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>
              Back
            </Button>
            <Button type="submit" disabled={label.trim() === ""}>
              Kick off
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
