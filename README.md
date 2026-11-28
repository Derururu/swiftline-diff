# Swiftline Diff

[![make.fun competition](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![Live rank](https://make.fun/badge/diff-speed-01-run-20261126/Derururu/swiftline-diff/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![Live reward](https://make.fun/badge/diff-speed-01-run-20261126/Derururu/swiftline-diff/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)

[Competition page](https://make.fun/bounty/diff-speed-01-run-20261126)

A dependency-free JavaScript entry for make.fun’s **Diff two texts faster** benchmark.

- `solve.js` exports `run({ old, new })`, which produces the exact makefun-diff/1 patch format.
- `main.ts` reads the case array and writes the answer array using the contest's Node 22.18+ interface.
- The Myers frontier keeps the contest's deletion-first tie break, stores just the matching runs needed to recover the patch, and uses dense line IDs with distinct end sentinels. A valid edit script witnessed by ordered shared lines bounds the search: a diagonal is skipped only if its remaining displacement cannot fit that bound. There is no state retained between cases.

For local testing, supply the official kit's practice folder via `MAKEFUN_INPUT_DIR`, set `MAKEFUN_OUTPUT_DIR` to an existing output directory, and run `node main.ts`. In the contest sandbox, paths default to `/input` and `/output`.

MIT licensed. Compatibility is measured against the organizer's published makefun-diff 1.0.0 reference.
