import { msg } from "gt-react";
import { m } from "~/i18n/messages";
import { formatDuration } from "~/lib/formatDuration";

// Modified from T3 Code: the server is local, so there's no clock offset to
// apply (`toServerClock` and the environment id are cut).
export function formatWorkingTimerNow(startIso: string): string {
  const startedAtMs = Date.parse(startIso);
  if (!Number.isFinite(startedAtMs)) {
    return m(msg("{seconds}s", { seconds: 0 }));
  }

  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
  if (elapsedSeconds < 60) {
    return m(msg("{seconds}s", { seconds: elapsedSeconds }));
  }

  return formatDuration(elapsedSeconds * 1_000);
}
