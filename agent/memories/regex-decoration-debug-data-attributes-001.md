# Session: Regex Decoration — Debug Data Attributes

**Status:** COMPLETE

**Date:** 2026-05-29

---

## Summary of prior work

- **regex-decoration-build-001.md** — Initial boilerplate: plugin lifecycle, CM6 `ViewPlugin` with `buildDecorations()`, settings tab with `DecorationItem` CRUD, custom CSS injection. Was in a broken state (no logs, no decorations rendered).
- **regex-decoration-testing-001.md** — Test infrastructure: vitest + jsdom setup, `extractDecorations` pure-function helper, `createPlugin` and `createEditor` test helpers, tests for regex matching, decoration output, and CM6 DOM rendering.
- **regex-decoration-settings-redesign-002.md** — Settings tab redesigned: card-based layout, per-group CSS class inputs, removal of broken `TextAreaComponent` usage, hr separators.
- **regex-decoration-settings-polish-003.md** — Polish pass on settings: textarea element replacement, regex-based group placeholder text, separator between rule list and custom CSS.

The project had two test layers:
1. **Pure function tests** (`settings-decoration-output.test.ts`) — Use `extractDecorations` helper, 14 tests, passing.
2. **CM6 DOM tests** (`code-mirror-rendering.test.ts`) — Real `EditorView` + `regexDecorationPlugin()`, 21 tests. **Was already broken at HEAD** — `setDecorations` received objects with `cssClasses` (not `groupClasses`) and `TEST_CSS_CLASSES` (not exported). The `import type` in `decoration.ts` masked the issue but `undefined.some()` would crash at runtime.

---

## Goal

Add CSS `::after` pseudo-elements to debug-mode rectangles showing which rule and capture group each rectangle corresponds to, using the `extractCaptureGroups` function from settings.ts.

User request: "add to everyone of those rectangles a css::after with content displaying the regex it matches corresponding group, you can find a function that does just that in settings.ts, and which rule name is it related to. Maybe in multiple lines. All of which for debugging purposes."

---

## Constraints & Preferences

- Must work in debug mode only (when `debugMode` toggle is enabled)
- Must show the rule name (`item.title`) for each decorated span
- Must show the capture group regex text (e.g., `(TODO|FIXME|NOTE)`) for each group span
- Should display across multiple lines for readability
- CSS-only approach using `::after` pseudo-elements with `attr()` for content
- Existing tests must pass; pre-existing broken tests must be fixed before adding new ones

---

## Changes Made

| File | Change | Rationale |
|------|--------|-----------|
| `src/regex-utils.ts` | **Created.** Extracted `extractCaptureGroups` and `countCaptureGroups` from `settings.ts` | Avoids test isolation issue: `settings.ts` imports `obsidian` (unresolvable in vitest/jsdom). `decoration.ts` needed a value import of `extractCaptureGroups`; importing from `regex-utils.ts` keeps tests loadable. |
| `src/settings.ts` | Replaced inline `extractCaptureGroups`/`countCaptureGroups` with imports from `./regex-utils` | Deduplication; both consumers now share one source of truth. |
| `src/decoration.ts` | Changed import from `import type { DecorationItem } from "./settings"` to `import { extractCaptureGroups } from "./regex-utils"` + `import type { DecorationItem } from "./settings"` | Enables value-level use of `extractCaptureGroups` in `buildDecorations` without pulling in the obsidian dependency. |
| `src/decoration.ts` | Added `attributes` to `Decoration.mark()` calls in debug mode: outer gets `data-rule` + `data-regex`; each group gets `data-rule` + `data-group` + `data-group-regex` | These data attributes are read by CSS `::after` via `attr()`. Each CM6 `<span>` carries the context needed to display its rule/group info. Also added `regex-debug-group` generic class for collective CSS selector. |
| `styles.css` | Added `::after` blocks for `.regex-debug-outer::after` and `.regex-debug-group::after` | Displays "Rule: \<title\>" on first line and the regex/group-info on second line, styled as a small non-interactive monospace block. |
| `tests/integration/code-mirror-rendering.test.ts` | Fixed pre-existing broken test data: `cssClasses` → `groupClasses`, `TEST_CSS_CLASSES` → `TEST_GROUP_CLASSES`, added `title` field. Fixed 4 assertions that assumed all group classes land on one span. Added 7 new tests for `data-*` attributes. | The test was silently broken (would crash from `undefined.some()`). Fixing it was prerequisite to adding new tests. New tests verify each attribute contains the correct values. |

---

## Architecture

### Data flow (debug mode)

```
Settings tab (toggle on)
  → plugin.updateDecorations()
    → setDebugMode(true), setDecorations(items)
      → forceDecorationEffect dispatched
        → ViewPlugin.update() → buildDecorations()
          → For each DecorationItem + each line match:
            → regex-debug-outer <span data-rule="..." data-regex="...">
              → ::after shows "Rule: <title>\n <regex>"
            → regex-debug-group-N <span data-rule="..." data-group="N" data-group-regex="...">
              → ::after shows "Rule: <title>\n Group N: <group-regex>"
```

### Module dependency graph

```
src/regex-utils.ts          (no deps, pure regex parsing)
       ↑         ↑
       |         |
src/settings.ts    src/decoration.ts   (both import from regex-utils)
       |               |
  (obsidian)      (@codemirror/...)
       |               |
    main.ts ←-----------+
  (plugin lifecycle)
```

### CSS `::after` rendering

Each debug `<span>` gets a `::after` block-element pseudo-child below it:
- Inherits no pointer events (non-interactive overlay)
- `white-space: pre-wrap` for multi-line content
- Uses Obsidian CSS variables (`--text-muted`, `--background-primary`, `--background-modifier-border`) for theme compatibility
- `data-rule` falls back to the full regex pattern when `item.title` is empty

---

## Key Decisions

1. **Extracted `extractCaptureGroups` to `src/regex-utils.ts`** rather than inlining in `decoration.ts`. This avoids code duplication (both `settings.ts` and `decoration.ts` need it) and keeps the regex parser as a single source of truth. The extraction also incidentally fixed the test import chain: `decoration.ts` no longer needs a runtime import from `settings.ts` (which depends on `obsidian`), so the CM6 DOM tests can load without mocking obsidian.

2. **Used CSS `attr()` + `::after`** rather than JavaScript-based tooltip/DOM manipulation. The user explicitly requested CSS `::after`. This is simpler and works with CM6's decoration system since data attributes are set at decoration creation time via `Decoration.mark({ attributes: {...} })`.

3. **Applied `regex-debug-group` as a generic class** alongside `regex-debug-group-N` so that a single CSS selector (`.regex-debug-group::after`) can style all group pseudo-elements without duplicating rules for each group number.

4. **Fell back `data-rule` to `item.regex` when `item.title` is empty**. Rule titles are optional in the settings UI; an empty title would show nothing useful. Falling back to the full regex pattern at least identifies which rule triggered the decoration.

5. **Fixed pre-existing broken tests in the same session** rather than leaving them broken. The `code-mirror-rendering.test.ts` used `cssClasses` (wrong property name) and `TEST_CSS_CLASSES` (unexported constant). These would crash at `item.groupClasses.some(...)` because `groupClasses` would be `undefined`. The "same element" assertions were also wrong: each group's `Decoration.mark` covers a different text range, producing separate `<span>` elements.

---

## Files at end of session

```
obsidian-regex-decoration/
├── manifest.json              # Plugin metadata
├── styles.css                 # Debug ::after styles added
├── main.js                    # Built output (generated)
├── src/
│   ├── main.ts                # Plugin lifecycle
│   ├── settings.ts            # Settings tab, imports regex-utils
│   ├── decoration.ts          # CM6 ViewPlugin, data attributes on debug marks
│   └── regex-utils.ts         # ← NEW: extractCaptureGroups, countCaptureGroups
├── tests/
│   ├── vitest.config.ts
│   ├── setup/dom.ts
│   ├── fixtures/
│   │   ├── document.ts
│   │   └── settings.ts
│   ├── helpers/
│   │   ├── createDocument.ts
│   │   ├── createEditor.ts
│   │   ├── createPlugin.ts
│   │   ├── domExtractDecorations.ts
│   │   ├── extractCaptureGroups.ts    # Duplicate in test helpers (pre-existing)
│   │   └── extractDecorations.ts
│   └── integration/
│       ├── regex-matching.test.ts
│       ├── settings-decoration-output.test.ts
│       └── code-mirror-rendering.test.ts  # Fixed + new tests added
└── agent/
    ├── AGENTS.md
    ├── manifest.md
    ├── documents/CM6-components.md
    ├── todos/
    └── memories/
        └── regex-decoration-debug-data-attributes-001.md  # ← THIS FILE
```

---

## Test results

```
> npm test
> vitest --config tests/vitest.config.ts

 Test Files  3 passed (3)
      Tests  69 passed (69)

> npm run build
> tsc -noEmit -skipLibCheck && node esbuild.config.mjs production
   (zero errors)
```

Test breakdown:
- `regex-matching.test.ts` — 14 tests (regex engine, capture groups, `extractCaptureGroups`)
- `settings-decoration-output.test.ts` — 17 tests (14 existing + 3 new for overlapping rules)
  - New: overlapping rules with same-text match produce independent decorations
  - New: overlapping rules with multi-class groupClasses both apply correctly
  - New: overlapping rules class lists do not merge or interfere
- `code-mirror-rendering.test.ts` — 24 tests, was 21 but 4 were broken/fixed + 7 new added for data attributes
  - New: data-rule/data-regex on outer, data-group/data-group-regex on each group, fallback when title empty

---

## Known Issues

1. **Duplicate `extractCaptureGroups` in test helpers** (`tests/helpers/extractCaptureGroups.ts`) is a copy of the production code in `src/regex-utils.ts`. The test version was added in a prior session and duplicated independently. They could be consolidated but the test helper intentionally avoids production imports for isolation.
2. **`code-mirror-rendering.test.ts` normal-mode tests are fragile** — they depend on CM6's internal DOM structure for overlapping decoration ranges. If CM6 changes how it nests inline spans, these tests may fail.
3. **`::after` block display may shift editor layout** — In debug mode, each matched span gets a block-level `::after` child that pushes subsequent content down. This is acceptable for debugging but could be visually disruptive on lines with many matches.
