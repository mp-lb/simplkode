import { Button } from "@/components/ui/button"

/** Asks whether to publish the branches that have no upstream yet. */
export function GitPublishPrompt({
  branches,
  onPublish,
  onSkip,
}: {
  branches: ReadonlyArray<string>
  onPublish: () => void
  onSkip: () => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <p>
        {branches.length === 1 ? "This branch has" : "These branches have"} no
        upstream yet:{" "}
        <span className="font-mono text-foreground">{branches.join(", ")}</span>
        . Publish {branches.length === 1 ? "it" : "them"}?
      </p>
      <div className="flex gap-2">
        <Button size="sm" autoFocus onClick={onPublish}>
          Publish
        </Button>
        <Button size="sm" variant="ghost" onClick={onSkip}>
          Skip
        </Button>
      </div>
    </div>
  )
}
