# Candidates — bulk IBAN validator (fastest CPU wins)

Win-rate triage: $2, paid top 3, 1,163 entrants at scan time => ~0.26% paid share,
but this is an objective speed contest (least CPU time, 1.9 s/test cap), so deep work:
every microsecond is rank. Calibration lesson applied: objective tasks are won on the
measured metric, not on completeness — optimise the hot loop, verify byte-for-byte.

## Correctness (all candidates checked against kit examples)

ex1-brief (3 lines), ex2-edges (32 lines: lowercase, spaces, empty/spaces-only lines,
non-ASCII letters, bad check digits, XX VALID, length edges), p1-practice (95,189 lines):
final implementation matches reference output byte-for-byte on all three (cmp clean),
run end-to-end as `node main.ts` with /input/<id>.in -> /output/<id>.out.
Note: a first naive draft wrongly forced XX lines INVALID; rules allow XX VALID —
caught by ex2-edges line 15 and fixed in the baseline before timing.

## Candidate implementations compared

1. Naive string/regex: toString, split, replace spaces, toUpperCase, regex test,
   rearranged-string mod loop, array join. (Baseline only, not in entry.)
2. A float accumulator: single-pass bytes, chunked float mod (acc %= 97 at 1e13).
3. B mod-per-char bytes: single-pass, % 97 every character (letter multiplier 100==3).
4. F table inline: MUL/ADD lookup tables (lowercase folded in table), inline finalize.
5. G = F + RED table: RED[x] = x mod 97 for x <= 969, hot loop has no % at all.
6. GH = G + n>3 branch first (most bytes are suffix chars) — FINAL.
   (Also tried: finalize-as-function — slower; skip-to-newline on invalid via
   indexOf — no gain on practice mix, dropped.)

## Timing (same process, warm, median; local Node v24, noisy shared VM)

p1-practice, 95,189 lines:
- naive string/regex   median 156.96 ms (min 142.07)
- B mod-per-char       median  32.29 ms (min  32.11)
- GH final             median  17.13 ms (min  16.73)  (~9.2x naive, ~1.9x B)

Synthetic big input, 285,579 lines / 8,088,969 bytes (p1 x3 + empty/short/non-ASCII lines):
- naive string/regex   median 470.24 ms (min 452.75)
- B mod-per-char       median  96.73 ms (min  95.12)
- GH final             median  51.85 ms (min  51.12)  (~9.1x naive, ~1.9x B)

Earlier same-run comparisons: A float-acc 132.90 ms vs B 86.80 ms vs naive 493.72 ms
on the big input (float accumulator loses to per-char mod); F 79.31 vs B 105.99;
G 60.77 vs F 103.20; GH 55.07 vs G 92.36 (big input, respective runs).
End-to-end `node main.ts` on p1-practice: ~249 ms wall locally including Node startup
(~170 ms of it startup on this VM); well inside the 1.9 s cap. Ranking is net CPU
vs null-entry control, so startup is largely netted out — hot-loop speed is what counts.

## Final design (main.ts)

- One pass over the raw Buffer; spaces skipped; a-z folded via table / first-two-chars.
- Suffix mod-97 accumulated during scan; 6-digit expanded prefix folded in at line end
  with 10^6 mod 97 = 27. No rearranged string ever built.
- MUL/ADD/RED lookup tables; no regex, no toUpperCase, no per-line allocation.
- Output preallocated (input/2 bytes, doubling grow for empty-line-heavy inputs),
  written as raw bytes; single writeFileSync.
- Empty file -> empty output; missing trailing LF tolerated (sentinel appended);
  non-ASCII bytes mark the line invalid, CC only when first two non-space chars are A-Z.

Expected rank: cannot know rivals' CPU; final is ~9x a straightforward implementation
and ~1.9x a solid byte-loop, which is the right side of the field for a speed contest.
Paid top 3 of 1,163 remains contested — no rank guarantee.

- 修订记录（2026-12-17 晚）：main.ts 末尾新增两行 mod97 折入说明注释，校验逻辑未改动，样例复测见汇报。
