

# Regex Decoration Plugin — Phase 1 Testing TODO List

## 1. Test Infrastructure Setup

* [ ] Initialize Vitest configuration

  * [ ] Set `environment: "jsdom"`
  * [ ] Enable `globals: true`
  * [ ] Register `setupFiles: ["./tests/setup/dom.ts"]`

* [ ] Create base test directory structure

  * [ ] `tests/fixtures/`
  * [ ] `tests/helpers/`
  * [ ] `tests/integration/`
  * [ ] `tests/setup/`

* [ ] Implement DOM setup file

  * [ ] Mock `ResizeObserver`
  * [ ] Prepare shared browser polyfills

* [ ] Add package scripts

  * [ ] `"test": "vitest"`

---

## 2. Test Fixtures Creation

* [ ] Create document fixture (`tests/fixtures/document.ts`)

  * [ ] Include multiline test document
  * [ ] Ensure only first line is valid match

* [ ] Create settings fixture (`tests/fixtures/settings.ts`)

  * [ ] Define regex rule
  * [ ] Define `debugMode: true`
  * [ ] Define CSS classes:

    * [ ] `status-tag`
    * [ ] `due-date`
    * [ ] `assigned-user`

* [ ] Create CSS fixture (`tests/fixtures/css.ts`)

  * [ ] Define `.status-tag`
  * [ ] Define `.due-date`
  * [ ] Define `.assigned-user`

---

## 3. Core Helper Functions

* [ ] `createDocument()`

  * [ ] Builds DOM-like text container
  * [ ] Supports multiline parsing

* [ ] `createPlugin()`

  * [ ] Initializes plugin with injected settings
  * [ ] Returns parser + decoration engine

* [ ] `extractDecorations()`

  * [ ] Runs regex engine over document
  * [ ] Returns decoration objects with ranges + classes

---

## 4. Regex Engine Validation Tests (Test Suite 1)

### File: `integration/regex-matching.test.ts`

* [ ] Compile regex safely

  * [ ] Ensure regex parses without errors

* [ ] Validate single correct match

  * [ ] Expect exactly 1 match from document

* [ ] Validate capture groups

  * [ ] Group 1 = `TODO`
  * [ ] Group 2 = `2025-05-29`
  * [ ] Group 3 = `Alice_42`

* [ ] Validate false-positive rejection

  * [ ] Reject malformed dates
  * [ ] Reject spacing errors
  * [ ] Reject invalid usernames
  * [ ] Reject near-matching formats

* [ ] Validate strict boundary matching

  * [ ] Ensure full-line match only
  * [ ] Ensure partial matches fail

---

## 5. Settings-Driven Decoration Tests (Test Suite 2)

### File: `integration/settings-decoration-output.test.ts`

* [ ] Apply settings to plugin engine

  * [ ] Inject regex rule
  * [ ] Inject CSS class mapping
  * [ ] Enable `debugMode`

* [ ] Validate decoration generation

  * [ ] Ensure decorations exist for matched line only
  * [ ] Ensure no decorations for invalid lines

* [ ] Validate class assignment

  * [ ] `TODO` → `status-tag`
  * [ ] `2025-05-29` → `due-date`
  * [ ] `Alice_42` → `assigned-user`

* [ ] Validate multi-class application

  * [ ] All 3 classes appear in output

* [ ] Validate range correctness

  * [ ] Decoration applies to exact token spans
  * [ ] No over-selection or under-selection

---

## 6. Debug Mode Validation

* [ ] Validate debug wrapper injection

  * [ ] `.regex-debug-match` exists
  * [ ] `.regex-debug-group` exists

* [ ] Validate debug group tagging

  * [ ] Group 1 debug class exists
  * [ ] Group 2 debug class exists
  * [ ] Group 3 debug class exists

* [ ] Ensure debug output does not affect matching logic

  * [ ] Debug = visual layer only

---

## 7. Rendering & Output Validation

* [ ] Validate semantic class output

  * [ ] status-tag rendered correctly
  * [ ] due-date rendered correctly
  * [ ] assigned-user rendered correctly

* [ ] Validate DOM structure integrity

  * [ ] No extra wrappers on non-matching lines
  * [ ] No duplicate decorations

* [ ] Validate deterministic output

  * [ ] Same input → same decoration result

---

## 8. Negative Testing Requirements

* [ ] Ensure invalid date formats do not match
* [ ] Ensure lowercase usernames are rejected
* [ ] Ensure missing angle brackets are rejected
* [ ] Ensure spacing variations fail matching
* [ ] Ensure malformed prefixes `[T0DO]` are rejected
* [ ] Ensure incomplete tokens are rejected

---

## 9. Success Criteria Validation Gate

* [ ] Exactly one match in full document
* [ ] All capture groups extracted correctly
* [ ] All false positives rejected
* [ ] All semantic classes applied correctly
* [ ] All debug classes present when enabled
* [ ] Settings fully control decoration output

---

## 10. Future Expansion Hooks (Do Not Implement Yet)

* [ ] Overlapping regex rules support
* [ ] Live update testing (incremental parsing)
* [ ] Performance benchmarking suite
* [ ] Editor lifecycle integration tests
* [ ] Regex conflict resolution tests
* [ ] Invalid regex recovery handling

---

If you want, I can convert this into:

* a GitHub issue template set
* a Vitest test scaffold with empty test files
* or a strict JSON task graph for automation pipelines
