import type { GitState } from "./git";

export type Mood = "happy" | "neutral" | "annoyed" | "sulking" | "panicked" | "lost";

export type Verdict = {
  mood: Mood;
  /** One factual line explaining why -- the pet's evidence, not its opinion. */
  because: string;
  /** How many of the recent commits in a row had lazy messages. */
  lazyStreak: number;
  hoursSinceCommit: number | null;
};

const HOUR = 3600;
const FRESH_HOURS = 4;   // "committed recently" window
const STALE_HOURS = 24;  // silence past this and the pet sulks

/** Messages that carry no information about what changed. */
const LAZY_WORDS = new Set([
  "fix", "fixes", "fixed", "wip", "asdf", "asdfasdf", "stuff", "things", "update",
  "updates", "changes", "misc", "tmp", "temp", "test", "oops", "typo", "more", ".",
  "..", "...", "x", "a", "final", "done", "cleanup", "minor", "revert", "amend",
]);

const MIN_MESSAGE_LENGTH = 12;

export function isLazy(message: string): boolean {
  const m = message.trim().toLowerCase();
  if (!m) return true;
  // Strip a conventional-commit prefix so "fix: fix" is judged on the part that matters.
  const body = m.replace(/^\w+(\([^)]*\))?!?:\s*/, "").trim();
  const words = body.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return true;
  if (LAZY_WORDS.has(body)) return true;
  if (body.length < MIN_MESSAGE_LENGTH) return true;
  return false;
}

function countLazyStreak(messages: string[]): number {
  let n = 0;
  for (const m of messages) {
    if (!isLazy(m)) break;
    n++;
  }
  return n;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Rounding to 0 hours reads as a bug, so name the sub-hour case explicitly. */
function ago(hours: number): string {
  return hours < 1 ? "in the last hour" : `${plural(Math.round(hours), "hour")} ago`;
}

/**
 * Pure: GitState in, Verdict out. Conditions overlap (a lazy message committed
 * ten minutes ago is both "fresh" and "lazy"), so order is the whole design.
 * Drama wins: panicked > sulking > annoyed > happy > neutral.
 */
export function judge(state: GitState): Verdict {
  const lazyStreak = countLazyStreak(state.recentMessages);
  const hoursSinceCommit =
    state.lastCommitAt === null ? null : (state.now - state.lastCommitAt) / HOUR;

  const base = { lazyStreak, hoursSinceCommit };

  if (!state.isRepo) {
    return { ...base, mood: "lost", because: "there is no git repo here" };
  }
  if (!state.hasCommits) {
    return { ...base, mood: "lost", because: "this repo has no commits yet" };
  }

  if (state.rewriteAt !== null) {
    const since = Math.max(0, (state.now - state.rewriteAt) / HOUR);
    const how =
      state.rewriteKind === "forced-update"
        ? "the remote was force-updated"
        : "history stopped being a fast-forward";
    return { ...base, mood: "panicked", because: `${how} ${ago(since)}` };
  }

  const hours = hoursSinceCommit!;
  if (hours >= STALE_HOURS) {
    return {
      ...base,
      mood: "sulking",
      because: `nothing committed in ${plural(Math.round(hours), "hour")}`,
    };
  }

  if (isLazy(state.lastCommitMessage ?? "")) {
    const streak = lazyStreak > 1 ? ` (${lazyStreak} in a row)` : "";
    return {
      ...base,
      mood: "annoyed",
      because: `last commit message was "${state.lastCommitMessage}"${streak}`,
    };
  }

  if (hours <= FRESH_HOURS) {
    return {
      ...base,
      mood: "happy",
      because: `a real commit ${ago(hours)}`,
    };
  }

  return {
    ...base,
    mood: "neutral",
    because: `last commit ${plural(Math.round(hours), "hour")} ago`,
  };
}
