import { Button } from "@/components/ui/button"
import { OnboardingBlock } from "./OnboardingBlock"
import { onboardingSteps } from "./onboardingSteps"
import { useOnboardingProgress } from "./useOnboardingProgress"

const ids = onboardingSteps.map((step) => step.id)

/**
 * Setting simplkode up, on one page: a block per step, worked through in
 * turn. Each folds into a check as it's done, and can be opened again.
 */
export function OnboardingPage({ onFinish }: { onFinish: () => void }) {
  const progress = useOnboardingProgress(ids)

  return (
    <div className="flex h-svh flex-col bg-background">
      {/* The window is dragged from here; its buttons sit over the far end. */}
      <div className="h-8 shrink-0 [-webkit-app-region:drag]" />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-6 pb-16">
          <header className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-lg font-medium">Welcome to simplkode</h1>
              <p className="text-muted-foreground">
                A few steps to get set up. You can change any of this later.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={onFinish}>
              Skip setup
            </Button>
          </header>
          <ol className="flex flex-col gap-2">
            {onboardingSteps.map((step, index) => (
              <li key={step.id}>
                <OnboardingBlock
                  step={step}
                  number={index + 1}
                  done={progress.done.has(step.id)}
                  open={progress.open === step.id}
                  onToggle={() => progress.toggle(step.id)}
                  onDone={() => progress.complete(step.id)}
                />
              </li>
            ))}
          </ol>
          {progress.finished ? (
            <div className="flex animate-in flex-col items-center gap-3 py-4 duration-300 fade-in">
              <p className="text-muted-foreground">You're all set.</p>
              <Button onClick={onFinish}>Start using simplkode</Button>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  )
}
