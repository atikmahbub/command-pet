#!/usr/bin/env bun
import { readGitState } from "./git";
import { judge, type Mood } from "./mood";
import { art, label } from "./art";
import { roast } from "./roasts";

const ESC = String.fromCharCode(27);
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code: string, s: string) => (useColor ? `${ESC}[${code}m${s}${ESC}[0m` : s);
const dim = (s: string) => c("2", s);

const MOOD_COLOR: Record<Mood, string> = {
  happy: "32",     // green
  neutral: "37",   // white
  annoyed: "33",   // yellow
  sulking: "34",   // blue
  panicked: "1;31" // bold red
  ,
  lost: "35",      // magenta
};

const state = readGitState();

if (process.argv.includes("--state")) {
  console.log(JSON.stringify({ state, verdict: judge(state) }, null, 2));
  process.exit(0);
}

const verdict = judge(state);
const line = roast(verdict.mood);

console.log();
for (const l of art(verdict.mood).split("\n")) {
  console.log(c(MOOD_COLOR[verdict.mood], l));
}
console.log();
console.log(`  gitpet is ${c(MOOD_COLOR[verdict.mood], label(verdict.mood))}`);
console.log(dim(`  ${verdict.because}`));
if (line) console.log(`  ${c("3", line)}`);
console.log();
