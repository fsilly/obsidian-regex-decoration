# Root Cause & Fix: Multi-line regexes don't match

## Root Cause
`buildDecorations` in `src/decoration.ts` and `extractDecorations` in `tests/helpers/extractDecorations.ts` were splitting the document text into lines and running `regex.exec(line)` on each individual line. Any regex containing `\n` never matched because a single line never contains newlines.

## Fix
Both functions now run the regex against the **full document text** (not per-line) and use the `m` (multiline) flag so `^`/`$` anchors still work at line boundaries for single-line regexes.

### Changes
- `src/decoration.ts:55` — `buildDecorations`: removed line-splitting loop, use `text` directly with `"gdm"` flags, use `indices[i]` directly (already absolute offsets in full text)
- `tests/helpers/extractDecorations.ts:17` — same refactor for the test helper
- `tests/integration/settings-decoration-output.test.ts` — added 5 integration tests for the multi-line block regex through the full `createPlugin` pipeline

### key detail
When using `exec()` on a substring (a single line), `match.indices` offsets are relative to that substring. When using `exec()` on full text, `match.indices` offsets are **absolute** in the full document. The fix removes the `lineStartOffset +` addition.

## Verification
- 97 tests pass (92 existing + 5 new block-regex integration tests)
- The block regex `\n{2,}((\s*[^\n-].*?[^:\s])\s*:\n((?:-\s+.+(?:\n|$))+))\n{2,}` now matches correctly through the full pipeline
