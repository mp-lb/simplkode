import { useAtom } from "jotai"
import { ListChecks, TriangleAlert } from "lucide-react"
import { Spinner } from "@/components/Spinner"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { jobCenterOpenAtom } from "./jobCenterOpenAtom"
import { JobCenterPanel } from "./JobCenterPanel"
import { useCenterJobs } from "./useCenterJobs"

/**
 * The toolbar's job center: a plain icon while nothing needs saying, a
 * spinner and count while jobs run, a warning while one is stuck. It opens
 * a popover listing them, with their history.
 */
export function JobCenterButton() {
  const [open, setOpen] = useAtom(jobCenterOpenAtom)
  const { jobs, now, clear } = useCenterJobs()
  const stuck = jobs.filter((job) => job.state === "failed").length
  const running = jobs.filter((job) => job.state === "running").length

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            size="xs"
            variant="ghost"
            aria-label="Jobs"
            className="[-webkit-app-region:no-drag]"
          />
        }
      >
        {stuck > 0 ? (
          <>
            <TriangleAlert className="text-destructive" />
            {stuck} stuck
          </>
        ) : running > 0 ? (
          <>
            <Spinner label="Jobs running" className="size-3.5" />
            {running} running
          </>
        ) : (
          <ListChecks />
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <JobCenterPanel
          jobs={jobs}
          now={now}
          onClear={clear}
          onOpen={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
}
