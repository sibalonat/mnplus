---
flag: bf899447
date: 2026-12-14 14:03
repo: mnplus
folder: /home/mnplus/work/PERSONALE/mnplus
session: (unknown)
written by: Claude by hand (no flag tool on this account)
kind: bug
area: writing
failure mode: overconfidence_and_hallucination
task: other
---

# Wrote 'came back three times' in a confirmed prompt for a mistake that happened three times, so it came back twice

- **What happened:** In the prompt for the 16 Dec blog post, which the founder confirmed with «Run it», I wrote that one kind of mistake (a clock time written without checking it) 'came back three times in one week'. The lessons file shows three occurrences (8, 9 and 12 Dec), so it came back twice. The same wording went into the post and the LinkedIn text. The fresh reader caught it before hand-over and it was fixed to 'showed up three times in one week'.
- **What the user said:** User didn't comment; observed by the model.
- **Repro:** Turn a list of N occurrences of a mistake into a sentence about repeats.
- **Evidence:** ~/.claude/rules/lessons-from-flags.md (three clock-time lessons dated 2026-12-08, 2026-12-09, 2026-12-12); posts/rules-after-rules.md; posts/2026/12/rules-after-rules.linkedin.md.

## Rule for next time

Before writing «came back N times» or «repeated N times», count the first occurrence apart: N occurrences means it came back N-1 times. When unsure, write «happened N times».

(in `~/.claude/rules/lessons-from-flags.md`)
