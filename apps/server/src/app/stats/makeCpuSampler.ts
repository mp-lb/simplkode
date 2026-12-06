// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";

type Times = { readonly busy: number; readonly total: number };

const readTimes = (): Times =>
  NodeOS.cpus().reduce(
    (sum, cpu) => {
      const { user, nice, sys, irq, idle } = cpu.times;
      const busy = user + nice + sys + irq;
      return { busy: sum.busy + busy, total: sum.total + busy + idle };
    },
    { busy: 0, total: 0 },
  );

/**
 * How busy the CPUs have been since the last sample, from 0 to 100, across
 * every core; null when the OS doesn't say or no time has passed.
 */
export const makeCpuSampler = () => {
  let last: Times | null = null;
  return (): number | null => {
    try {
      const now = readTimes();
      const before = last;
      last = now;
      if (before === null) return null;
      const total = now.total - before.total;
      if (total <= 0) return null;
      return Math.min(
        100,
        Math.max(0, ((now.busy - before.busy) / total) * 100),
      );
    } catch {
      return null;
    }
  };
};
