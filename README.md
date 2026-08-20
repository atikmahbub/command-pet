# gitpet

A small ASCII creature that lives in your terminal and judges your git habits.
Run `gitpet` in any repo. It reads git, computes a mood, says something, exits.
Nothing is stored -- the mood is recomputed from scratch every run.

## Moods

| Mood | Trigger | Precedence |
|---|---|---|
| panicked | a history rewrite in the last 24h | 1 |
| sulking | no commit in 24h+ | 2 |
| annoyed | last commit message is lazy | 3 |
| happy | a real commit in the last 4h | 4 |
| neutral | anything else | 5 |
| lost | not a repo, or no commits yet | -- |

Conditions overlap, so precedence is the design: a lazy commit made ten minutes
ago is both "fresh" and "lazy", and the grumpier reading wins.

## Rewrite detection

Git records no "force-push" event -- only where refs pointed over time, in the
reflog. So gitpet infers it, in `src/git.ts`:

1. **Ancestry walk.** For each consecutive pair of HEAD reflog entries, ask
   `git merge-base --is-ancestor <older> <newer>`. A non-zero exit means the
   old tip is unreachable from the one that replaced it -- the definition of a
   non-fast-forward. Works offline, needs no remote, catches your own rebases.
2. **Forced-update label.** If the branch has an upstream, the remote-tracking
   ref's reflog says `forced-update` outright when a fetch saw a non-fast-forward.
   Catches someone *else* rewriting the branch under you.

Both are bounded to the last 24h so an old rebase doesn't leave the pet
permanently screaming. Caveat: the reflog is local-only and expires (~90 days),
so this is best-effort by nature.

## Layout

    src/git.ts     runs git, returns raw facts (GitState)
    src/mood.ts    GitState -> Verdict  (pure, no I/O -- the only real logic)
    src/art.ts     Mood -> ASCII face
    src/roasts.ts  Mood -> random line
    src/index.ts   wires it together and prints

`mood.ts` is pure so you can hand it a fake `GitState` and check the answer
without staging a repo into a particular condition.

## Usage

    bun install
    bun link          # makes `gitpet` available everywhere
    gitpet
    gitpet --state    # dump the raw GitState + verdict as JSON

Set `NO_COLOR=1` to drop the ANSI colors.

## As a git wrapper

Any arguments gitpet does not recognise are handed straight to git, and the pet
reacts afterwards:

    gitpet commit -m "wip"     # commits for real, then the cat judges it
    gitpet push
    gitpet rebase -i HEAD~3

stdio is inherited, so editors, pagers and prompts work normally. The exit code
is git's own, and a failed command gets no cat. Only state-changing commands get
a reaction -- see `REACTS_TO` in `src/index.ts`; `add`, `status` and `log` pass
through silently.

If you want this everywhere, alias it:

    alias git=gitpet           # in .zshrc
