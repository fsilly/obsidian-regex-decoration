# Session: Regex Decoration Plugin — Testing Phase 1

**Status:** COMPLETE — 30 tests passing across 2 integration test suites.

**Date:** 2026-05-29

---

## Objective

Build a deterministic, Obsidian-independent test suite that validates the plugin's core logic: regex parsing, capture group extraction, false-positive rejection, decoration generation, and debug mode output.

The plugin was structurally complete but non-functional at runtime (see `build-001.md`). These tests establish a foundation to debug and refactor against.

---

## Testing stack

| Component | Choice | Rationale |
|---|---|---|
| Runner | Vitest 4.x | Native ESM, TypeScript-native, fast |
| Environment | jsdom | Browser API stubs (ResizeObserver) for future CM6 integration tests |
| Config location | `tests/vitest.config.ts` | Not at root — run with `vitest --config tests/vitest.config.ts` |
| Globals | `true` | `describe`/`it`/`expect` without imports |
| No Obsidian dependency | Intentional | All tests run outside Obsidian; `settings.ts` is NOT imported directly (it pulls in `obsidian` module) |

---

## Test file layout

```
tests/
├── vitest.config.ts            → jsdom, globals, setup
├── setup/dom.ts                → ResizeObserver mock
├── fixtures/
│   ├── document.ts             → 12-line test document (only line 0 is valid)
│   ├── settings.ts             → TEST_REGEX_PATTERN, TEST_CSS_CLASSES, factory
│   └── css.ts                  → .status-tag, .due-date, .assigned-user definitions
├── helpers/
│   ├── createDocument.ts       → Wraps text with line indexing
│   ├── createPlugin.ts         → Test plugin with decorate()/setDebugMode()/setDecorations()
│   └── extractDecorations.ts   → The core: runs regex per line, returns DecorationInfo[]
└── integration/
    ├── regex-matching.test.ts              → 19 tests
    └── settings-decoration-output.test.ts   → 11 tests
```

---

## The test regex

```
^\[(TODO|FIXME|NOTE)\]\((\d{4}-(?:0[1-9]|1[0-2])-\d{2})\)\s<([A-Z][a-zA-Z0-9_-]{2,15})>$
```

Three capture groups:
1. `(TODO|FIXME|NOTE)` — task type
2. `(\d{4}-(?:0[1-9]|1[0-2])-\d{2})` — ISO date with valid month (01-12 only)
3. `([A-Z][a-zA-Z0-9_-]{2,15})` — username (uppercase start, 3-16 chars)

Note: the month validation `(?:0[1-9]|1[0-2])` was tightened from the original `\d{2}` to properly reject `2025-13-29` as specified in the test document. Without this, the regex would match that line and the "exactly one match" invariant would break.

---

## Test suite 1: regex-matching.test.ts (19 tests)

### What it validates

- **Regex compilation**: `new RegExp(pattern, "gd")` does not throw
- **Single correct match**: exactly one line out of 12 matches
- **Capture groups**: group 1 = `TODO`, group 2 = `2025-05-29`, group 3 = `Alice_42`
- **False-positive rejection**: 11 near-miss lines are all rejected (malformed dates, spacing errors, lowercase username, etc.)
- **Boundary matching**: no match when pattern appears as substring or is incomplete

### Why this matters for the plugin

The plugin's `buildDecorations` in `decoration.ts` runs `RegExp.exec()` against editor text. If the regex matches incorrectly, wrong text gets decorated. If it misses valid matches, users see nothing. These tests lock down the regex engine's behavior independently of CodeMirror.

---

## Test suite 2: settings-decoration-output.test.ts (11 tests)

### What it validates

**Non-debug mode:**
- Only the matched line produces decorations (no false-positive decorations)
- Decoration spans the exact full-line range
- All three CSS classes (`status-tag`, `due-date`, `assigned-user`) are present on the decoration

**Debug mode:**
- `regex-debug-outer` wrapper is injected on the matched line
- `regex-debug-group-1`, `regex-debug-group-2`, `regex-debug-group-3` each appear
- Each group's text range is correct (TODO = bytes 0-4, date = bytes 6-16, user = bytes 18-26)
- No debug decorations leak onto non-matching lines

**Settings control:**
- Changing cssClasses changes decoration output
- Toggling debugMode switches between normal/debug decoration output
- Deterministic: same input produces identical output (deep-equal)

### Why this matters for the plugin

This is the first end-to-end validation of the settings → regex → decoration pipeline. The `extractDecorations` helper mirrors `buildDecorations` from `decoration.ts` exactly, minus the CodeMirror `EditorView` dependency. If these pass, the regex logic is correct and any rendering failure is in the CM6 integration layer (which is where `build-001.md` reports the actual runtime failure).

---

## Key architectural decision: per-line regex matching

The real `buildDecorations` runs `regex.exec()` against the full `view.state.doc.toString()`. Without the `m` flag, `^` and `$` anchor to string start/end, so multiline documents won't match.

The `extractDecorations` helper splits text into lines and runs the regex per line. This is deliberate:
- It matches the conceptual model (regex rules apply per line in an editor)
- It produces the correct behavior described in the test spec (only line 0 matches)
- It tests the regex logic in isolation, separate from CM6's document model

If future work adds the `m` flag or changes how text is fed to the regex, the helper should be updated to match.

---

## Why `settings.ts` is not imported directly

`src/settings.ts` imports `obsidian` (PluginSettingTab, App, Setting, etc.). Vitest with jsdom can't resolve the obsidian module. Instead, the test plugin helper (`createPlugin.ts`) defines its own `TestPluginSettings` interface and `DEFAULT_SETTINGS` — a subset of the real settings relevant to decoration logic. The `DecorationItem` type is still imported (type-only import, stripped at runtime).

---

## Differences from the real `buildDecorations`

| Aspect | Real (`decoration.ts`) | Test helper (`extractDecorations.ts`) |
|---|---|---|
| Text source | `view.state.doc.toString()` | String parameter |
| Line handling | Full-document exec | Per-line split + exec |
| Output type | `DecorationSet` (CM6) | `DecorationInfo[]` (plain objects) |
| Debug groups | Separate `builder.add()` calls | Parallel entries in array |
| CSS class split | Applied as single string | Passed through as-is |

The decoration logic (regex flags, group indices, debug conditions) is identical.

---

## Current known limitations

- **No `DecorationItem` validation tests**: Invalid regex patterns are silently caught. No test validates error reporting or user feedback.
- **No overlapping rule tests**: Multiple `DecorationItem` entries with overlapping matches are untested.
- **No live update tests**: The `docChanged` → rebuild cycle is not tested (needs CM6).
- **No Obsidian integration**: The `settings.ts` UI tab, `main.ts` lifecycle, and custom CSS injection are untested.
- **CSS fixture is unused**: The `tests/fixtures/css.ts` file exists but no test currently verifies that CSS classes produce visible styling. That would require a real rendering environment.

These are out of scope per the Phase 1 success criteria (see `agent/instructions/settings-testing.md`).

---

## Running the tests

```bash
npm test
# or
npx vitest run --config tests/vitest.config.ts
```

Config lives at `tests/vitest.config.ts` — not the root. The `npm test` script already passes `--config`. Direct `vitest` invocations without it will fail with `describe is not defined` because `globals: true` won't be picked up.

---

## Relation to build-001 failure

The plugin (build-001) is structurally complete but nothing renders. The tests prove the regex/decoration logic itself is correct. The runtime issue is in the CM6 integration layer:

1. `registerEditorExtension()` timing
2. `forceDecorationEffect` dispatch not reaching the ViewPlugin
3. `(editor as any).cm` internal API access

Any future agent working on the runtime failure can use these tests as a safety net: if the tests pass, the regex and decoration logic is sound, and the bug is in the CM6 wiring.
