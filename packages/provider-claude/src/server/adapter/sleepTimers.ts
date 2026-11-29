

// Claude Code 2.1.310's integer parsing for auto:N. Scientific notation counts only when it is an
// integer, grouped digits (1_000, 1,000, or 1 000) are joined, and anything else uses parseInt.
const CLAUDE_SCIENTIFIC_INTEGER = /^[+-]?(\d+(\.\d*)?|\.\d+)[eE][+-]?\d+$/;

const CLAUDE_GROUPED_INTEGER = /^[+-]?\d{1,3}([_,\u00A0\u202F ])\d{3}(?:\1\d{3})*$/;

export function parseClaudeInteger(text: string): number {
  const value = text.trim();
  if (value.length <= 32 && CLAUDE_SCIENTIFIC_INTEGER.test(value)) {
    const number = Number(value);
    return Number.isInteger(number) ? number : Number.NaN;
  }
  if (value.length <= 32 && CLAUDE_GROUPED_INTEGER.test(value)) {
    return Number.parseInt(value.replace(/[_,\u00A0\u202F ]/g, ""), 10);
  }
  return Number.parseInt(value, 10);
}

const CLAUDE_SLEEP_DURATION = String.raw`(?:\d[\w.]*|\$\(\([\d\s+*/%-]+\)\)|\$\{\w+(?::?[-=]\d[\w.]*)?\}|\$\w+)`;

const CLAUDE_SLEEP_TIMER_START = new RegExp(
  String.raw`^[ \t\n]*sleep[ \t]+(?:${CLAUDE_SLEEP_DURATION}|"${CLAUDE_SLEEP_DURATION}"|'\d[\w.]*')[ \t]*(?:$|;|&&|\n)`,
);

// Bash separates words only with spaces and tabs, so `\s` would read `true\rnpm` as `true`.
const CLAUDE_SLEEP_TIMER_REPORT = /^[ \t]*(?:$|(?:date|echo|printf|true|:)(?:[ \t]|$))/;

// A background command that only sleeps for a finite time, then at most prints the time or a
// note, is a timer the agent set to check back, which Claude wakes it for when it ends. Any other
// step (`sleep 5 && npm run dev`) may never end, so that command is not a timer.
export function isClaudeSleepTimer(command: string | undefined): boolean {
  const start = command === undefined ? null : CLAUDE_SLEEP_TIMER_START.exec(command);
  if (command === undefined || start === null) return false;
  const steps = splitClaudeSleepTimerSteps(command.slice(start[0].length));
  return steps !== undefined && steps.every((step) => CLAUDE_SLEEP_TIMER_REPORT.test(step));
}

// Splits at unquoted `;`, `&&` and newlines. Gives up on anything a report never needs that could
// run or hide another command: pipes, `||`, a lone `&`, subshells, heredocs, substitutions, `${…}`,
// `$'…'`, comments, and unbalanced quotes or escapes.
function splitClaudeSleepTimerSteps(tail: string): string[] | undefined {
  const steps: string[] = [];
  let step = "";
  let quote: string | undefined;
  for (let index = 0; index < tail.length; index++) {
    const char = tail[index] ?? "";
    const next = tail[index + 1] ?? "";
    if (quote === "'") {
      if (char === "'") quote = undefined;
      step += char;
      continue;
    }
    if (char === "\\") {
      if (next === "") return undefined;
      step += char + next;
      index++;
      continue;
    }
    if (char === "`" || (char === "$" && "({'\"".includes(next) && next !== "")) return undefined;
    if (quote === '"') {
      if (char === '"') quote = undefined;
      step += char;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
    } else if (char === ";" || char === "\n" || (char === "&" && next === "&")) {
      steps.push(step);
      step = "";
      if (char === "&") index++;
      continue;
    } else if (char === "&" ? next !== ">" && tail[index - 1] !== ">" : "|()<#".includes(char)) {
      return undefined;
    }
    step += char;
  }
  if (quote !== undefined) return undefined;
  steps.push(step);
  return steps;
}
