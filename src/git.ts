import { spawnSync } from "bun";

/** Output field separator: git writes a NUL for %x00, which subjects cannot contain. */
const SEP = String.fromCharCode(0);

/** Everything gitpet knows about the repo. Raw facts only -- no judgement here. */
export type GitState = {
  isRepo: boolean;
  hasCommits: boolean;
  branch: string | null;
  /** Unix seconds of the most recent commit. */
  lastCommitAt: number | null;
  lastCommitMessage: string | null;
  /** Subject lines, newest first. */
  recentMessages: string[];
  /** Unix seconds of the most recent detected history rewrite, if any. */
  rewriteAt: number | null;
  /** How we spotted the rewrite -- flavours the panic line. */
  rewriteKind: "non-fast-forward" | "forced-update" | null;
  now: number;
};

function git(args: string[]): { ok: boolean; out: string } {
  const r = spawnSync(["git", ...args], { stdout: "pipe", stderr: "pipe" });
  return { ok: r.exitCode === 0, out: r.stdout.toString().trim() };
}

/** Exit code only -- used for merge-base --is-ancestor, where failure is the signal. */
function gitOk(args: string[]): boolean {
  return spawnSync(["git", ...args], { stdout: "ignore", stderr: "ignore" }).exitCode === 0;
}

/**
 * Force-pushes leave no event behind -- git only records where refs pointed over
 * time. So we infer a rewrite two ways, and take whichever fired most recently.
 */
function detectRewrite(now: number, windowSecs: number) {
  let at: number | null = null;
  let kind: GitState["rewriteKind"] = null;

  const hit = (ts: number, k: NonNullable<GitState["rewriteKind"]>) => {
    if (ts >= now - windowSecs && (at === null || ts > at)) {
      at = ts;
      kind = k;
    }
  };

  // 1. Ancestry walk over HEAD's reflog. If an older tip is not reachable from
  //    the tip that replaced it, history changed shape under us. Works offline,
  //    with no remote, and catches your own force-pushes / rebases / hard rewinds.
  const log = git(["reflog", "--date=unix", "--format=%H%x00%gd%x00%gs", "-n", "100"]);
  if (log.ok && log.out) {
    const entries = log.out.split("\n").map((line) => {
      const [hash, selector, subject = ""] = line.split(SEP);
      const ts = Number(selector?.match(/@\{(\d+)\}/)?.[1] ?? NaN);
      return { hash, ts, subject };
    });
    for (let i = 0; i + 1 < entries.length; i++) {
      const newer = entries[i]!;
      const older = entries[i + 1]!;
      if (!newer.hash || !older.hash || Number.isNaN(newer.ts)) continue;
      if (newer.ts < now - windowSecs) break; // reflog is newest-first; the rest is older still
      if (newer.hash === older.hash) continue;
      if (!gitOk(["merge-base", "--is-ancestor", older.hash, newer.hash])) {
        hit(newer.ts, "non-fast-forward");
      }
    }
  }

  // 2. If we track a remote, git labels non-fast-forward fetches outright.
  //    Catches someone *else* rewriting the branch we are sitting on.
  const upstream = git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"]);
  if (upstream.ok && upstream.out) {
    const remoteLog = git([
      "reflog", "show", "--date=unix", "--format=%gd%x00%gs", "-n", "50",
      `refs/remotes/${upstream.out}`,
    ]);
    if (remoteLog.ok && remoteLog.out) {
      for (const line of remoteLog.out.split("\n")) {
        const [selector, subject = ""] = line.split(SEP);
        if (!/forced-update/.test(subject)) continue;
        const ts = Number(selector?.match(/@\{(\d+)\}/)?.[1] ?? NaN);
        if (!Number.isNaN(ts)) hit(ts, "forced-update");
      }
    }
  }

  return { at, kind };
}

export function readGitState(now = Math.floor(Date.now() / 1000)): GitState {
  const empty: GitState = {
    isRepo: false, hasCommits: false, branch: null,
    lastCommitAt: null, lastCommitMessage: null, recentMessages: [],
    rewriteAt: null, rewriteKind: null, now,
  };

  if (!gitOk(["rev-parse", "--is-inside-work-tree"])) return empty;

  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  const head = git(["log", "-1", "--format=%ct%x00%s"]);
  if (!head.ok || !head.out) {
    return { ...empty, isRepo: true, branch: branch.ok ? branch.out : null };
  }

  const [ts, subject = ""] = head.out.split(SEP);
  const recent = git(["log", "-20", "--format=%s"]);
  const rewrite = detectRewrite(now, 24 * 60 * 60);

  return {
    isRepo: true,
    hasCommits: true,
    branch: branch.ok ? branch.out : null,
    lastCommitAt: Number(ts),
    lastCommitMessage: subject,
    recentMessages: recent.ok && recent.out ? recent.out.split("\n") : [],
    rewriteAt: rewrite.at,
    rewriteKind: rewrite.kind,
    now,
  };
}
