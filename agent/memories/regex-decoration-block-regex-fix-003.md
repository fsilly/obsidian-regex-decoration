# Session: Regex Decoration — Multi-line block regex fix saga

**Status:** IN PROGRESS (deferred by user)
**Date:** 2026-05-29

## Summary of prior work

- Previous sessions established the plugin's core decoration engine using CM6 `ViewPlugin.fromClass()`, `RangeSetBuilder`, and `Decoration.mark()` with `"gd"` flags (see `regex-decoration-build-001.md`).
- Settings tab was redesigned with `groupClasses` array, debug mode, and data attributes for group identification (see `regex-decoration-settings-redesign-002.md`, `regex-decoration-settings-polish-003.md`).
- CM6 rendering tests were added using `EditorView` with a real DOM environment (see `regex-decoration-code-mirror-rendering-001.md`).
- `regex-decoration-block-regex-fix-002.md` identified the root cause: per-line `exec()` never matches `\n`-containing regexes. The initial fix switched to full-text matching with `"gdm"` flags.

## Goal

Get the multi-line block regex `\n{2,}((\s*[^\n-].*?[^:\s])\s*:\n((?:-\s+.+(?:\n|$))+))\n{2,}` rendering in Obsidian. The regex works correctly in Node.js and in CM6 jsdom tests but produces no visible output in Obsidian.

## Constraints & Preferences

- Simple regexes (no `\n`) must keep their original per-line behavior — using `"gdm"` universally broke `^`/`$` anchors for simple regexes in Obsidian tests.
- Multi-line regexes must produce per-line `Decoration.mark` segments, not one multi-line mark (CM6 in Obsidian appears to reject multi-range marks).
- All 102 existing tests must pass; clean TypeScript and production build.
- The `extractDecorations` test helper must mirror the production engine exactly.

## Changes Made

| Change | Why | Files |
|--------|-----|-------|
| **Fix A: Dual-mode routing** | Simple regexes use per-line `"gd"` matching (unchanged). Multi-line regexes use full-text `"gdm"` matching with a new `addMatch` helper. | `src/decoration.ts`, `tests/helpers/extractDecorations.ts` |
| **Added integration tests** | Verify the block regex works through the full `createPlugin` pipeline, debug containment, and multi-occurrence. | `tests/integration/settings-decoration-output.test.ts` |
| **Added CM6 rendering tests** | Verify multi-occurrence block regex produces correct DOM in a real CM6 `EditorView`. | `tests/integration/code-mirror-rendering.test.ts` |
| **Fix B: Per-line decoration segmentation** | Replace `addRange` function that splits multi-line ranges into per-line segments using `text.indexOf("\n")`. All regexes use full-text `"gd"` (no `m`). Each segment is a single-line `Decoration.mark`. | `src/decoration.ts` (add `addRange`, change `"gdm"`→`"gd"`), `tests/helpers/extractDecorations.ts` (same flags) |
| **Reverted to Fix A** | Fix B also failed in Obsidian. User chose to revert and defer. | `src/decoration.ts` (remove `addRange`, revert to `"gdm"`), `tests/helpers/extractDecorations.ts` (revert to `"gdm"`) |
| **Improved block-match test assertion** | Group 1 (`block-match`) was only checked `toBeDefined()` — added explicit text-range check like groups 2/3. | `tests/integration/settings-decoration-output.test.ts` |
| **Added console.log debugging** | Logs text length, regex pattern, match count, and group contents on each `exec()`. | `src/decoration.ts` (left in place for future debugging) |

## Architecture

After Fix A (current state):

```
User edits settings
  → setDecorations(updatedArray)
  → forceDecorationEffect dispatched
    → buildDecorations(view, currentDecorations)
      → view.state.doc.toString()          // full document text
      → for each DecorationItem:
          isMultiLine = regex.includes("\\n")
          if yes:
            new RegExp(regex, "gdm")        
            regex.exec(fullText)             // full-text matching
          if no:
            for each line:
              new RegExp(regex, "gd")
              regex.exec(line)               // per-line matching
          → addMatch(builder, match, item, ...)
            → builder.add(from, to, Decoration.mark({class}))
            → debug: builder.add(... regex-debug-outer ...
            → groups: builder.add(... regex-debug-group-N ...
      → builder.finish()
```

### Key type: `RegExpExecWithIndices`

```typescript
interface RegExpExecWithIndices extends RegExpExecArray {
  indices: Array<[number, number] | undefined>;
}
```

Using this to avoid TS errors with the `d` flag's `indices` property.

## Key Decisions

| Decision | Rationale |
|----------|-----------|
| **Fix A: Dual-mode** | Simple regexes never contain `\n`, so they keep per-line `"gd"` matching and `^`/`$` work correctly. Multi-line regexes need full-text matching. The `isMultiLine` check is `item.regex.includes("\\n")` — brittle but simple and correct for practice. |
| **Fix A uses `"gdm"` flags** | The `m` flag is needed for full-text matching so `$` (used inside `(?:\n|$)` in the block regex) matches at line boundaries. Without `m`, `$` only matches end-of-string, which would cause incorrect behavior for interior blocks. |
| **Fix B: Per-line segmentation** | Avoids multi-range `Decoration.mark` entirely by splitting each match at `\n` boundaries. This should work around any CM6 version that rejects or silently drops multi-range marks. Implemented via `addRange()` helper. |
| **Fix B uses `"gd"` (no `m`)** | Since ranges are already split by `\n`, there's no multi-line mark. The `m` flag is unnecessary and removing it eliminates the subtle `(?:^|$)`-at-line-boundary behavior change that broke simple regexes in Obsidian. |
| **Reverted to Fix A** | Fix B also failed in Obsidian. Both approaches work identically in tests (102/102 pass). The Obsidian CM6 version may have a fundamental incompatibility with multi-line regex matching that neither approach solves. |
| **Test helper mirrors production** | `extractDecorations` uses the same `isMultiLine` check and same `"gdm"`/`"gd"` flag routing. This ensures the test suite accurately reflects the production behavior. |

## Files at end of session

```
src/
  main.ts                  → Plugin lifecycle (unchanged this session)
  settings.ts              → Settings UI (unchanged this session)
  decoration.ts            → Core engine: buildDecorations, addMatch, regexDecorationPlugin
  regex-utils.ts           → extractCaptureGroups helper (unchanged this session)
tests/
  helpers/
    extractDecorations.ts  → Test helper that mirrors decoration.ts
    createPlugin.ts        → Pipeline test wrapper (unchanged this session)
  integration/
    regex-matching.test.ts → 34 regex engine unit tests (unchanged this session)
    settings-decoration-output.test.ts → 20+ tests including block regex integration
    code-mirror-rendering.test.ts → 26 tests including CM6 DOM rendering
  vitest.config.ts         → Vitest config (unchanged this session)
data.json                  → Runtime settings (gitignored)
main.js                    → Bundled output (gitignored)
manifest.json              → Plugin metadata (unchanged this session)
styles.css                 → Debug styling (unchanged this session)
agent/
  manifest.md              → Project overview
  AGENTS.md                → Agent conventions
  documents/
    CM6-components.md      → CM6 architecture reference
  memories/
    regex-decoration-block-regex-fix-002.md  → Previous session notes
    regex-decoration-block-regex-fix-003.md  ← This file
```

## Test results

```
npm test:  Test Files 3 passed (3), Tests 102 passed (102)
npm build: tsc -noEmit -skipLibCheck && node esbuild.config.mjs production  →  OK
```

## Known Issues

1. **Multi-line block regex does NOT render in Obsidian.** Tests pass, but the plugin produces no visible output (neither group classes nor debug rectangles) for `\n`-containing regexes when running inside Obsidian. Simple regexes work fine. Root cause unknown — likely a CM6 version-specific issue in Obsidian's editor environment.

2. **Debug console logs remain in `decoration.ts`** — the `console.log("[regex-deco] ...")` calls in the multi-line path are left in place for future debugging. Remove them once the issue is resolved.

3. **`isMultiLine` detection is string-based** — `item.regex.includes("\\n")` is fragile. A future regex that uses `\r\n` or other multi-line constructs would not be detected.

4. **Both Fix A and Fix B produce identical test results** (102/102 pass) but both fail in Obsidian. This suggests the problem is not in the matching or decoration logic itself, but in how Obsidian's CM6 runtime applies the marks — possibly a version incompatibility.

5. **No error messages appear in Obsidian's dev console** when the block regex fails to render (as of last report with Fix A). If Fix A's `console.log` output appears but no decorations result, the regex is matching but the decorations are being silently dropped by CM6.
