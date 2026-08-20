#!/usr/bin/env bun
import { spawnSync } from "bun";
import { readGitState } from "./git";
import { judge, type Mood } from "./mood";
import { art, label } from "./art";
import { roast } from "./roasts";

const ESC = String.fromCharCode(27);
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code: string, s: string) => (useColor ? `${ESC}[${code}m${s}${ESC}[0m` : s);
const dim = (s: string) => c("2", s);

const MOOD_COLOR: Record<Mood, string> = {
  happy: "32",      // green
  neutral: "37",    // white
  annoyed: "33",    // yellow
  sulking: "34",    // blue
  panicked: "1;31", // bold red
  lost: "35",       // magenta
};

/** Read git, judge it, draw the pet. */
function showPet() {
  const verdict = judge(readGitState());
  const line = roast(verdict.mood);
  const color = MOOD_COLOR[verdict.mood];

  console.log();
  for (const l of art(verdict.mood).split("\n")) console.log(c(color, l));
  console.log();
  console.log(`  gitpet is ${c(color, label(verdict.mood))}`);
  console.log(dim(`  ${verdict.because}`));
  if (line) console.log(`  ${c("3", line)}`);
  console.log();
}

/**
 * Commands worth an opinion. `add`, `status`, `log` and friends fall through
 * silently -- a cat after every `git status` stops being funny fast.
 * Add to this set if you want the pet to be chattier.
 */
const REACTS_TO = new Set([
  "commit", "push", "pull", "merge", "rebase", "reset",
  "checkout", "switch", "revert", "cherry-pick", "am", "fetch", "clone",
]);

const args = process.argv.slice(2);

if (args[0] === "--state") {
  const state = readGitState();
  console.log(JSON.stringify({ state, verdict: judge(state) }, null, 2));
  process.exit(0);
}

if (args.length === 0) {
  showPet();
  process.exit(0);
}

// Anything else is a git command: run it for real, then let the pet react.
// stdio is inherited so editors, pagers and prompts all still work.
const result = spawnSync(["git", ...args], {
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
});

// Only react if git actually succeeded -- a cheerful cat after a failed push
// would be worse than no cat.
if (result.exitCode === 0 && REACTS_TO.has(args[0]!)) showPet();

process.exit(result.exitCode);
