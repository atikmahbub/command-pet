import type { Mood } from "./mood";

/**
 * String.raw so the backslashes in the ears survive without escaping.
 * Every face is the same 4 lines tall, so the output never jumps around.
 */
const ART: Record<Mood, string> = {
  happy: String.raw`
   /\_/\    ~
  ( ^_^ )  /
  (  u  ) /
   "" ""    `,

  neutral: String.raw`
   /\_/\
  ( -_- )
  (  o  )
   "" ""    `,

  annoyed: String.raw`
   /\_/\   .
  ( >_< ) //
  (  n  )
   "" ""    `,

  sulking: String.raw`
   /\_/\
  ( ;_; )
  (  ,  )  .
   "" ""   ..`,

  panicked: String.raw`
  \ /\_/\ /
  -( OoO )-
  /(  W  )\
   "" ""    `,

  lost: String.raw`
   /\_/\   ?
  ( ?_? )
  (  ~  )
   "" ""    `,
};

const LABEL: Record<Mood, string> = {
  happy: "happy",
  neutral: "fine, i guess",
  annoyed: "annoyed",
  sulking: "sulking",
  panicked: "PANICKED",
  lost: "lost",
};

export function art(mood: Mood): string {
  return ART[mood].replace(/^\n/, "");
}

export function label(mood: Mood): string {
  return LABEL[mood];
}
