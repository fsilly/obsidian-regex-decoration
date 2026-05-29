

# Regex Decoration Plugin — Phase 1 Testing Architecture (LLM Spec)

## 1. Goal of the System

We are building a **regex-driven text decoration engine** that:

1. Reads **user-defined settings**
2. Compiles a **strict regex rule**
3. Scans a Markdown document
4. Extracts **capture groups**
5. Maps capture groups → **semantic CSS classes**
6. Produces deterministic **decoration ranges**
7. Renders them in a **CodeMirror 6 test environment**
8. Verifies correctness using **Vitest outside Obsidian**

---

## 2. Key Principle (Critical)

This system is NOT testing UI.

It is testing a deterministic transformation pipeline:

```txt
settings
  ↓
regex parsing
  ↓
match + capture extraction
  ↓
semantic mapping
  ↓
decoration model
  ↓
CodeMirror rendering
  ↓
test assertions (DOM + structured output)
```

---

## 3. Architecture Overview

We separate the system into 5 layers:

### Layer 1 — Settings Layer (Input Contract)

Defines rules:

```ts
type PluginSettings = {
  debugMode: boolean;
  rules: Array<RegexRule>;
};
```

```ts
type RegexRule = {
  regex: RegExp;
  cssClasses: string[]; // positional mapping to capture groups
};
```

Example:

```ts
const settings: PluginSettings = {
  debugMode: true,
  rules: [
    {
      regex:
        /^\[(TODO|FIXME|NOTE)\]\((\d{4}-\d{2}-\d{2})\)\s<([A-Z][a-zA-Z0-9_-]{2,15})>$/,
      cssClasses: ["status-tag", "due-date", "assigned-user"]
    }
  ]
};
```

---

### Layer 2 — Regex Engine Layer

Responsibilities:

* execute regex on full document
* enforce strict matching (no partial matches outside rule definition)
* return structured matches

```ts
type Match = {
  from: number;
  to: number;
  groups: Array<{
    value: string;
    from: number;
    to: number;
    index: number;
  }>;
};
```

---

### Layer 3 — Semantic Mapping Layer

Maps capture groups → CSS classes:

```ts
type Decoration = {
  from: number;
  to: number;
  class: string;
};
```

Rules:

* group[0] = full match (optional decoration)
* group[i] → cssClasses[i - 1]
* strict positional mapping (Phase 1)

---

### Layer 4 — Decoration Model Layer

This is the **testable core output**.

```ts
type DecorationSet = Decoration[];
```

This is what tests should validate first (before DOM).

---

### Layer 5 — Renderer Layer (CodeMirror 6)

Only responsibility:

* convert DecorationSet → CodeMirror decorations

No logic should exist here.

---

# 4. Why This Architecture Is Correct

This architecture is valid because it enforces:

## 4.1 Determinism

Same input always produces same output:

```txt
settings + document → decoration set (pure function)
```

No hidden state.

---

## 4.2 Testability

Each layer is independently testable:

| Layer            | Test Type       |
| ---------------- | --------------- |
| Settings         | unit            |
| Regex engine     | integration     |
| Mapping          | unit            |
| Decoration model | integration     |
| Renderer         | DOM integration |

---

## 4.3 Separation of Concerns

* Regex logic is isolated from UI
* UI (CodeMirror) is isolated from logic
* Settings are pure data

This prevents:

* Obsidian coupling
* UI-induced bugs
* state drift

---

## 4.4 Debug Mode Safety

Debug mode becomes just another transformation layer:

```txt
decoration + debug metadata → enriched decoration
```

Not a side effect.

---

# 5. Testing Stack

## Required Tools

### Vitest

```ts
vitest
```

### DOM environment

```ts
jsdom
```

### CodeMirror 6

```ts
@codemirror/state
@codemirror/view
@codemirror/commands
@codemirror/language
```

### Optional utilities

```ts
@testing-library/dom
```

---

# 6. Vitest Configuration

## vitest.config.ts

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup/dom.ts"]
  }
});
```

---

## tests/setup/dom.ts

```ts
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

global.requestAnimationFrame = (cb: FrameRequestCallback) =>
  setTimeout(() => cb(Date.now()), 16) as unknown as number;
```

---

# 7. Test Directory Structure

```txt
tests/
├── fixtures/
│   ├── document.ts
│   ├── settings.ts
│
├── helpers/
│   ├── createEditor.ts
│   ├── extractDecorations.ts
│   ├── runPlugin.ts
│
├── integration/
│   ├── regex-matching.test.ts
│   ├── settings-output.test.ts
│
├── setup/
│   ├── dom.ts
```

---

# 8. Core Boilerplate Code

## 8.1 Create CodeMirror Editor

```ts
import { EditorState } from "@codemirror/state";
import { EditorView, Decoration } from "@codemirror/view";

export function createEditor(doc: string, pluginExtension: any) {
  return new EditorView({
    state: EditorState.create({
      doc,
      extensions: [pluginExtension]
    })
  });
}
```

---

## 8.2 Extract Decorations (TEST CORE)

This is the most important helper.

```ts
export function extractDecorations(view: EditorView) {
  const decorations: any[] = [];

  view.dom.querySelectorAll("[class]").forEach((el) => {
    const classList = Array.from(el.classList);

    decorations.push({
      text: el.textContent,
      classes: classList
    });
  });

  return decorations;
}
```

(Phase 2 will improve this with range mapping; Phase 1 keeps it simple.)

---

## 8.3 Regex Processor (CORE LOGIC)

```ts
export function processDocument(
  doc: string,
  settings: PluginSettings
): Decoration[] {
  const rule = settings.rules[0];
  const regex = new RegExp(rule.regex);

  const match = regex.exec(doc);
  if (!match) return [];

  const decorations: Decoration[] = [];

  for (let i = 1; i < match.length; i++) {
    const value = match[i];

    const start = match.index + doc.slice(match.index).indexOf(value);
    const end = start + value.length;

    decorations.push({
      from: start,
      to: end,
      class: rule.cssClasses[i - 1]
    });
  }

  return decorations;
}
```

---

## 8.4 Plugin Extension Wrapper (CodeMirror Layer)

```ts
import { EditorView, Decoration } from "@codemirror/view";

export function regexPlugin(settings: PluginSettings) {
  return EditorView.decorations.of((view) => {
    const decorations = processDocument(
      view.state.doc.toString(),
      settings
    );

    return Decoration.set(
      decorations.map((d) =>
        Decoration.mark({ class: d.class }).range(d.from, d.to)
      )
    );
  });
}
```

---

# 9. Core Test Example (Phase 1)

## regex-matching.test.ts

```ts
import { describe, it, expect } from "vitest";
import { createEditor } from "../helpers/createEditor";
import { regexPlugin } from "../../src/plugin";
import { settings } from "../fixtures/settings";

describe("regex decoration pipeline", () => {
  it("matches only valid line and applies correct classes", () => {
    const doc = `
[TODO](2025-05-29) <Alice_42>
[TODO](25-05-29) <Alice_42>
`;

    const view = createEditor(doc, regexPlugin(settings));

    const result = view.dom.innerHTML;

    expect(result).toContain("status-tag");
    expect(result).toContain("due-date");
    expect(result).toContain("assigned-user");

    // ensure invalid line is not decorated
    expect(result).not.toContain("25-05-29");
  });
});
```

---

# 10. Why This Testing Model Works

## 10.1 It avoids brittle UI coupling

We do NOT test:

* Obsidian rendering
* CSS layout
* editor internals

We DO test:

* deterministic transformation of text → decorations

---

## 10.2 It enforces strict correctness

Because regex is anchored:

* only full valid match passes
* all malformed variants fail

This ensures:

> no accidental partial highlighting bugs

---

## 10.3 It scales cleanly

Later phases can add:

* multiple regex rules
* overlapping decorations
* priority system
* incremental updates
* performance optimizations

Without changing Phase 1 structure.

---

# 11. Summary

This architecture is correct because:

* settings are the single source of truth
* regex processing is deterministic
* capture mapping is explicit and positional
* decoration output is pure data
* renderer is isolated (CodeMirror only)
* tests validate transformation, not UI

---

If you want next step, I can extend this into:

* Phase 2 (multi-regex + priority system)
* proper range-based decoration extraction (no DOM parsing)
* or a production-ready CodeMirror 6 extension pattern (statefield + transaction-based updates)
