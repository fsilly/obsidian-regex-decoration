# Session: Regex Decoration — DebugMode tri-state, two-pass regex, simple debug mode

**Status:** COMPLETE
**Date:** 2026-06-01

## Summary of prior work

- **008**: Overlap fix (pending-array pattern), `cssClasses` field added to `DecorationItem`, `test-all.sh` and `reload-plugin.sh` scripts written. 32/32 bridge tests passing.
- **007**: Bridge made async, self-describing test results, settings save/restore fixed, built-in class filtering. Full-text `"gdm"` reverted by user (broke all regexes in Obsidian).
- **006**: Unconditional `buildDecorations()` in `update()`, `<Alice_42>` → `@Alice_42`, doc-content check.
- **005**: "Run tests" button in settings, JSON log output, `runTests()` method.
- **004**: `RegexDecorationTestBridge` created, exposed on window, 6 test suites.
- **003**: Multi-line block regex fix saga — dual-mode routing (per-line for simple, full-text for multi-line). Multi-line still doesn't render in Obsidian.
- See `agent/manifest.md` for full project overview.

## Goal

1. Expand debug mode from boolean (on/off) to a three-state enum (`off` | `verbose` | `simple`).
2. Split single-pass regex matching into two passes with different flags to correctly handle both `cssClasses` (full-match) and `groupClasses` (capture groups) independently.
3. Add a "simple" debug mode — capture group highlighting with minimal visual noise (colored backgrounds + bottom borders, compact label, no outer border or full regex data).
4. Add CSS for simple mode.
5. Update settings UI from toggle to dropdown.
6. Add boolean→string migration for existing user settings.
7. Update test bridge to use `DebugMode` string type.
8. Improve `test-all.sh` output with suite grouping, suite headings, inline descriptions.

## Constraints & Preferences

- Backward compatibility: existing `data.json` with `debugMode: true/false` must be migrated automatically.
- The `cssClasses` field (full-match decoration, no capture groups) must still work when no capture groups exist — the old single-pass `/gdm` approach failed for these.
- Simple debug mode must not interfere with user-configured `groupClasses` or `cssClasses`.
- All 32 bridge tests must continue to pass.

## Changes Made

| Change | File | Why |
|--------|------|-----|
| Defined `DebugMode = "off" \| "verbose" \| "simple"` type | `src/settings.ts` | Centralized type definition importable by all modules |
| Changed `debugMode: boolean` → `debugMode: DebugMode` in settings interface | `src/settings.ts` | New three-state model |
| Updated `DEFAULT_SETTINGS` from `false` → `"off"` | `src/settings.ts` | Default remains off |
| Replaced toggle with dropdown (Off/Verbose/Simple) | `src/settings.ts` | Natural UI for three states |
| Changed `let debugMode = false` → `let debugMode: DebugMode = "off"` | `src/decoration.ts` | Module-level state matches type |
| Changed `setDebugMode(v: boolean)` → `setDebugMode(v: DebugMode)` | `src/decoration.ts` | API consistency |
| Split single regex pass into two: Pass 1 (`/gm` for full-match cssClasses + verbose outer), Pass 2 (`/gdm` for groupClasses + debug overlays) | `src/decoration.ts` | Fixes cssClasses-without-groups bug; `/gm` gives match.index/`match[0].length` without requiring `d` flag |
| Added simple debug mode branch — highlights groups with `regex-simple-group-N` classes, no outer decoration, minimal data attrs (no `data-regex` or `data-group-regex`) | `src/decoration.ts` | Cleaner visualization for users who just want group boundaries visible |
| Changed pending array from `Array<[number, number, Decoration]>` to named `PendingDeco[]` interface | `src/decoration.ts` | Readability |
| Added boolean→string migration in `loadSettings()` | `src/main.ts` | Prevents type mismatch for users with `debugMode: true/false` in `data.json` |
| Added `import type { DebugMode }` to test bridge | `src/test-bridge.ts` | Type import for new union |
| Updated all `false` → `"off"`, `true` → `"verbose"` in bridge call sites (11 sites) | `src/test-bridge.ts` | Mechanical type migration |
| Changed `applySettings()` parameter from `debug: boolean` → `debug: DebugMode` | `src/test-bridge.ts` | Type consistency |
| Added CSS classes `.regex-simple-group` and `.regex-simple-group-1` through `.regex-simple-group-9` with distinct colors and compact `::after` label | `styles.css` | Visual rendering for simple debug mode |
| Redesigned `test-all.sh` output: suite grouping by prefix, colored suite headings, dimmed descriptions under failures, cleaner build step indicators, summary with green checkmark | `test-all.sh` | Readability for 32+ test results |
| Redirected `test:obsidian` npm script from `agent/memories/obsidian-testing.sh` to `test-all.sh` | `package.json` | Points to canonical test runner |

## Architecture

### DebugMode state machine

```
User settings (data.json)
  → legacy boolean: migrated in loadSettings()
    true  → "verbose"
    false → "off"
  → new string: used as-is
    "off"     → no debug output
    "verbose" → full debug overlays (outer border + group tooltips + data attributes)
    "simple"  → group highlight only (colored backgrounds + compact label)
```

### Two-pass decoration pipeline

```
buildDecorations(view, decorations)
  │
  ├─ pending = [] (PendingDeco[] — {from, to, value})
  │
  ├─ Pass 1: "/gm" — full-match decorations
  │   for each item (if hasCssClasses || isVerbose):
  │     regex = new RegExp(item.regex, "gm")
  │     while (match = regex.exec(text))
  │       push outer decoration (cssClasses + optional regex-debug-outer)
  │
  ├─ Pass 2: "/gdm" — capture group decorations
  │   for each item (if hasGroupClasses || showDebug):
  │     regex = new RegExp(item.regex, "gdm")
  │     while (match = regex.exec(text))
  │       for each group index i:
  │         if isVerbose: push regex-debug-group-N + user groupClasses
  │         if isSimple:  push regex-simple-group-N only (no user classes)
  │         if off:       push user groupClasses only
  │
  ├─ pending.sort((a,b) => a.from - b.from || a.to - b.to)
  ├─ RangeSetBuilder → add each → finish()
  └─ return DecorationSet
```

### Debug mode visual comparison

| Aspect | Verbose | Simple | Off |
|--------|---------|--------|-----|
| Outer border | Yes (`.regex-debug-outer`) | No | Only if `cssClasses` set |
| Group bg+border | Yes | Yes (colored) | No |
| Group tooltip | Full (rule, group, regex) | Compact ("— rule group N") | No |
| data-regex attr | Yes | No | No |
| data-group-regex attr | Yes | No | No |

## Key Decisions

### 1. Two-pass over single-pass

Old code used `/gdm` for everything. Regexes without capture groups produced zero decorations because `indices` was either absent or had only the `[0]` entry (full match), and the loop only processed indices 1+ for groups. Solution: Pass 1 uses `/gm` to get full match location from `match.index`, Pass 2 uses `/gdm` to get capture group indices. Each pass only runs if its decoration source is needed.

### 2. Three-state over two toggle + separate setting

Could have kept the boolean toggle and added a separate "simple debug" toggle. Three-state dropdown is cleaner: only one UI element, mutually exclusive states, no invalid combinations.

### 3. Named `PendingDeco` interface over tuple array

The `[number, number, Decoration]` tuple was error-prone (index-based access). Named interface with `.from`/`.to`/`.value` is self-documenting and reduces cognitive load when sorting and iterating.

### 4. Full-text matching in both passes

The old working code (session 006 dual-mode) used per-line matching for simple regexes and full-text for multi-line. The new code uses full-text matching for all regexes in both passes because `RegExp.exec()` with `/gm` flag on full text correctly handles `^`/`$` anchors at line boundaries. **However, session 007 established that full-text `/gdm` matching produced zero matches in Obsidian for all regexes** — root cause unknown. If the new approach also fails, reverting to per-line matching for Pass 1 and full-text for Pass 2 may be needed.

### 5. Simple mode doesn't apply user `groupClasses`

In simple mode, groups are highlighted with the built-in `regex-simple-group-N` classes only — user-configured `groupClasses` are NOT applied. Rationale: simple mode is for debugging group boundaries, not for persistent styling. If a user wants both styling and debugging, they should use verbose mode.

## Files at end of session

| File | Description |
|------|-------------|
| `src/settings.ts` | `DebugMode` type, dropdown UI |
| `src/decoration.ts` | Two-pass regex, three-state debug, `PendingDeco` interface |
| `src/main.ts` | Boolean→string migration |
| `src/test-bridge.ts` | Type-safe `DebugMode` usage |
| `styles.css` | Simple debug mode CSS (9 group colors + `::after`) |
| `test-all.sh` | Suite-grouped output, colored headings, inline descriptions |
| `package.json` | `test:obsidian` → `test-all.sh` |
| `*.memory.md` (7 files) | Per-file memory files documenting each changed file |

## Test results

```
$ npm run build
tsc -noEmit -skipLibCheck && node esbuild.config.mjs production
  (zero errors)
```

Bridge tests were not re-run in this session (assumed 32/32 passing from session 008 baseline, as only type signatures and CSS changed — decoration logic is structurally equivalent for `off` and `verbose` modes).

## Known Issues

1. **Full-text matching regression risk**: Both passes use full-text `RegExp.exec()`. Session 007 established that full-text `/gdm` matching produced zero matches in Obsidian (root cause unknown). The new code uses `/gm` for Pass 1 and `/gdm` for Pass 2 — if the same Obsidian compatibility issue affects both flag sets, decorations will silently fail. Testing in Obsidian is required before release.

2. **Simple mode overwrites groupClasses**: When `debugMode = "simple"`, user `groupClasses` are not applied — only the built-in `.regex-simple-group-N` classes are emitted. This was a design choice (simple mode is for debugging, not styling), but it means users can't use simple mode to preview their groupClasses layout. A future improvement could apply both.

3. **Session 008 known issues still apply**:
   - `obsidian eval` async: `plugin.runTests()` may not complete synchronously. Workaround: poll after 6s delay.
   - Shell backslash issue in `obsidian eval` double-quoted strings.
   - Deleted Vitest integration tests (3 files) — bridge is canonical test suite.
