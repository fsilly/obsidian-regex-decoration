
# LLM-READY TODO — Regex Decoration Plugin (Phase 1 Test Suite)

This is a strict implementation checklist for an agent responsible for building the **Vitest + CodeMirror 6 external test harness** for the regex decoration plugin.

The goal is to fully validate the **settings → regex → capture → decoration → rendered output pipeline**.

---

# 1. Environment Setup TODO

## 1.1 Install dependencies

* Install Vitest
* Install jsdom
* Install CodeMirror 6 core packages

```txt
vitest
jsdom
@codemirror/state
@codemirror/view
@codemirror/commands
@codemirror/language
```

Optional:

```txt
@testing-library/dom
```

---

## 1.2 Configure Vitest

Create `vitest.config.ts`:

* set environment to `"jsdom"`
* enable globals mode
* register setup file

```ts
test: {
  environment: "jsdom",
  globals: true,
  setupFiles: ["./tests/setup/dom.ts"]
}
```

---

## 1.3 Setup DOM polyfills

Create `tests/setup/dom.ts`:

* mock `ResizeObserver`
* mock `requestAnimationFrame`

---

# 2. Core Architecture Implementation TODO

## 2.1 Define settings model

Create:

```ts
PluginSettings
RegexRule
```

Rules must include:

* `regex`
* `cssClasses[]` (positional mapping)

---

## 2.2 Implement deterministic processing pipeline

Create function:

```ts
processDocument(doc, settings) → Decoration[]
```

Responsibilities:

* execute regex
* enforce full match only
* extract capture groups
* compute offsets
* map groups → cssClasses

Constraints:

* NO DOM usage
* NO CodeMirror usage
* PURE function only

---

## 2.3 Define decoration model

Create:

```ts
type Decoration = {
  from: number;
  to: number;
  class: string;
};
```

---

## 2.4 Implement CodeMirror extension wrapper

Create:

```ts
regexPlugin(settings)
```

Responsibilities:

* read document
* call `processDocument`
* convert output into CodeMirror `Decoration.set`
* apply `Decoration.mark`

No business logic allowed here.

---

# 3. Test Infrastructure TODO

## 3.1 Create editor factory

Implement:

```ts
createEditor(doc, pluginExtension)
```

Responsibilities:

* initialize CodeMirror 6 EditorView
* inject plugin extension
* return view instance

---

## 3.2 Create decoration extraction helper

Implement:

```ts
extractDecorations(view)
```

Responsibilities:

* scan DOM
* collect decorated spans
* return:

```ts
{
  text: string,
  classes: string[]
}
```

---

# 4. Test Data TODO

## 4.1 Create strict regex fixture

Use EXACT regex:

```regex
^\[(TODO|FIXME|NOTE)\]\((\d{4}-\d{2}-\d{2})\)\s<([A-Z][a-zA-Z0-9_-]{2,15})>$
```

---

## 4.2 Create test document (adversarial input)

Include:

* 1 valid match
* multiple invalid near-matches:

  * bad date formats
  * spacing errors
  * invalid usernames
  * missing brackets
  * lowercase violations
  * malformed structure

Only FIRST LINE must match.

---

## 4.3 Create settings fixture

```ts
debugMode: true
rules: [
  {
    regex,
    cssClasses: ["status-tag", "due-date", "assigned-user"]
  }
]
```

---

# 5. Test Suite TODO

## 5.1 Regex Matching Test

Create test:

* run `processDocument`
* assert:

### Must validate:

* exactly 1 match
* correct capture group extraction
* correct offsets per group
* all invalid lines produce zero output

---

## 5.2 Settings → Decoration Test

Create integration test:

* apply plugin with settings
* render document in CodeMirror

Assert:

### Required:

* `.status-tag` exists
* `.due-date` exists
* `.assigned-user` exists

### Required correctness:

* invalid lines NOT decorated
* only valid line produces output

---

## 5.3 Capture Mapping Validation Test

Validate strict mapping:

| Group | Expected class |
| ----- | -------------- |
| 1     | status-tag     |
| 2     | due-date       |
| 3     | assigned-user  |

Assert:

* correct text spans mapped
* no swapped mapping
* no missing mapping

---

## 5.4 Debug Mode Test

When `debugMode = true`:

Assert:

* debug classes exist
* group-level debug markers exist
* debug does NOT alter correctness of semantic mapping

---

# 6. DOM Validation TODO

Ensure:

* decorations appear in DOM
* no decorations on invalid lines
* no partial match rendering
* no duplicate decorations

---

# 7. Core Invariants (MUST NEVER BREAK)

## Invariant 1

Only fully valid regex matches are decorated.

## Invariant 2

Capture groups map strictly by index order.

## Invariant 3

Invalid lines produce zero output.

## Invariant 4

Settings fully determine output (no hidden state).

## Invariant 5

processDocument is pure.

---

# 8. Acceptance Criteria (Phase 1 COMPLETE WHEN)

* [ ] 1 valid match detected
* [ ] all invalid matches rejected
* [ ] correct 3-group mapping
* [ ] correct CSS classes applied
* [ ] DOM reflects correct decorations
* [ ] debug mode is observable and testable
* [ ] no dependency on Obsidian APIs
* [ ] pipeline is deterministic

---

# 9. Architectural Constraint Reminder

The system must remain:

```txt
settings → pure transformation → decoration model → renderer → DOM
```

No logic is allowed inside:

* CodeMirror view layer
* DOM inspection logic (except test assertions)
* plugin rendering wrapper

---

# END OF TODO SPEC
