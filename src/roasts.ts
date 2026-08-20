import type { Mood } from "./mood";

/** Small hand-written pools. Only the grumpy moods get a line. */
const LINES: Partial<Record<Mood, string[]>> = {
  annoyed: [
    "\"fix\". fix what. fix WHAT.",
    "future you is going to read that message and feel nothing.",
    "git blame is going to point at this and shrug.",
    "i have seen keyboard mashing with more intent.",
    "you had a whole 72 characters and used four of them.",
    "one word. bold choice for something you'll need in six months.",
  ],
  sulking: [
    "the repo is cold. i can feel it.",
    "i have been sitting in this working tree alone.",
    "not one commit. i checked. twice.",
    "the staging area is empty and so am i.",
    "was it something i said.",
    "other repos get commits, you know.",
  ],
  panicked: [
    "WHERE DID THE COMMITS GO.",
    "the history moved. THE HISTORY MOVED.",
    "reflog is the only thing holding this together right now.",
    "someone rewrote the past and did not tell me.",
    "i saw a commit that is no longer reachable. i saw it.",
  ],
  lost: [
    "there is nothing to judge here. i am adrift.",
    "no repo, no purpose.",
  ],
};

export function roast(mood: Mood, rng: () => number = Math.random): string | null {
  const pool = LINES[mood];
  if (!pool || pool.length === 0) return null;
  return pool[Math.floor(rng() * pool.length)]!;
}
