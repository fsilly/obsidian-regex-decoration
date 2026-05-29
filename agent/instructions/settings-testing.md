
# Regex Decoration Plugin — Testing Architecture (Phase 1)

## Purpose

This document defines the first testing architecture for the regex decoration plugin.

The plugin parses user-defined regex rules from settings and applies decorations to matching text inside documents.

At this stage, testing is performed entirely outside of Obsidian.

The goal is NOT to test Obsidian UI components or settings controls.

The goal IS to validate:

* settings-driven behavior
* regex parsing correctness
* capture group extraction
* false-positive rejection
* decoration-to-text mapping
* rendered class output
* debug decoration output

This phase intentionally avoids testing:

* Obsidian rendering internals
* settings tabs
* editor-specific implementation details
* visual layout behavior

The tests should focus on deterministic plugin behavior.

---

# Core Testing Philosophy

Settings testing does NOT mean:

* checking whether a checkbox visually toggles
* checking whether Obsidian renders a textbox correctly
* testing Obsidian's settings framework

Settings testing DOES mean:

* changing plugin settings
* applying them to a document
* verifying the resulting behavior

The system under test is:

```txt
settings
↓
regex parsing
↓
capture extraction
↓
decoration generation
↓
rendered output
```

The tests should validate observable behavior produced from settings.

---

# Testing Stack

## Test Runner

Vitest

Reasoning:

* native ESM support
* TypeScript-friendly
* fast execution
* modern Vite-compatible ecosystem
* better compatibility with modern package structures
* simpler setup than Jest for this environment

---

## DOM Environment

jsdom

Reasoning:

* browser APIs required
* DOM inspection required
* rendered output verification required

---

## Recommended Libraries

### Core

```txt
vitest
jsdom
```

### Additional Utilities

```txt
@testing-library/dom
```

Reasoning:

* future DOM querying
* future UI interaction tests
* clearer assertions

---

# Required Vitest Configuration

## Test Environment

```ts
environment: "jsdom"
```

Required because tests rely on browser-like DOM APIs.

---

## Globals

```ts
globals: true
```

Improves readability of many small integration tests.

---

## Setup Files

A setup file must exist for:

* browser polyfills
* DOM mocks
* shared helpers

Expected future responsibilities:

* ResizeObserver mock
* requestAnimationFrame mock
* shared document utilities

---

# Suggested Test Directory Structure

```txt
tests/
├── fixtures/
│   ├── document.ts
│   ├── settings.ts
│   ├── css.ts
│
├── helpers/
│   ├── createDocument.ts
│   ├── createPlugin.ts
│   ├── extractDecorations.ts
│
├── integration/
│   ├── regex-matching.test.ts
│   ├── settings-decoration-output.test.ts
│
├── setup/
│   ├── dom.ts
│
└── vitest.config.ts
```

---

# Chosen Regex

## Final Regex

```regex
^\[(TODO|FIXME|NOTE)\]\((\d{4}-\d{2}-\d{2})\)\s<([A-Z][a-zA-Z0-9_-]{2,15})>$
```

---

# Why This Regex Was Chosen

The regex intentionally contains:

* strict formatting
* multiple delimiters
* multiple semantic sections
* exactly 3 capture groups
* many opportunities for near-matches

This makes it ideal for integration testing.

---

# Capture Groups

## Group 1

```txt
(TODO|FIXME|NOTE)
```

Represents a semantic task type.

Expected examples:

* TODO
* FIXME
* NOTE

---

## Group 2

```txt
(\d{4}-\d{2}-\d{2})
```

Represents an ISO-style date.

Expected format:

* YYYY-MM-DD

---

## Group 3

```txt
([A-Z][a-zA-Z0-9_-]{2,15})
```

Represents a constrained username.

Rules:

* must start with uppercase
* minimum length constraints
* restricted character set

---

# Chosen Test Document

Only the first line should match.

```txt
[TODO](2025-05-29) <Alice_42>
[TODO](25-05-29) <Alice_42>
[TODO](2025/05/29) <Alice_42>
[TODO] (2025-05-29) <Alice_42>
[TODO](2025-05-29)<Alice_42>
[TODO](2025-05-29) <alice_42>
[TODO](2025-05-29) <Al>
[T0DO](2025-05-29) <Alice_42>
[TODO](2025-05-29) <Alice 42>
[TODO](2025-05-29) Alice_42
TODO(2025-05-29) <Alice_42>
[NOTE](2025-13-29) <Alice_42>
```

---

# Why This Document Was Chosen

The document intentionally contains:

* malformed dates
* spacing errors
* capitalization issues
* invalid usernames
* malformed syntax
* visually similar false positives

This validates:

* regex precision
* false-positive rejection
* strict capture extraction

---

# Test 1 — Regex Matching Validation

## Goal

Validate:

* exactly one successful match
* correct capture group extraction
* rejection of all near-matches

---

# Expected Match

```txt
[TODO](2025-05-29) <Alice_42>
```

---

# Expected Captures

## Group 1

```txt
TODO
```

## Group 2

```txt
2025-05-29
```

## Group 3

```txt
Alice_42
```

---

# What This Test Validates

```txt
document scanning
regex compilation
capture extraction
capture indexing
false-positive rejection
```

This is the foundational parser integration test.

---

# Test 2 — Settings-Driven Decoration Output

## Goal

Validate:

* settings application
* class assignment
* debug mode rendering
* rendered output correctness

This is the first true settings integration test.

---

# Chosen Settings Fixture

```txt
debugMode: true
```

Decoration rule:

```txt
regex:
^\[(TODO|FIXME|NOTE)\]\((\d{4}-\d{2}-\d{2})\)\s<([A-Z][a-zA-Z0-9_-]{2,15})>$

cssClasses:
status-tag due-date assigned-user
```

---

# Why Multiple Classes Are Required

This validates:

* class splitting
* multiple class assignment
* decoration composition

A single class would not sufficiently exercise the pipeline.

---

# CSS Fixture

## status-tag

```css
.status-tag {
  background: #0047ff;
  color: white;
  font-weight: bold;
  padding: 2px 4px;
}
```

---

## due-date

```css
.due-date {
  color: #00c853;
  text-decoration: underline;
}
```

---

## assigned-user

```css
.assigned-user {
  background: #ff1744;
  color: yellow;
  border-radius: 6px;
}
```

---

# Debug Mode Expectations

Debug mode should inject additional classes.

Expected conceptual examples:

```txt
.regex-debug-match
.regex-debug-group
.regex-debug-group-1
.regex-debug-group-2
.regex-debug-group-3
```

Use actual implementation names during execution.

---

# Required Assertions For Test 2

## Only First Line Decorated

False positives must produce no decorations.

This is critical.

---

## Semantic Classes Exist

Expected:

* status-tag
* due-date
* assigned-user

---

## Debug Classes Exist

Expected:

* debug wrappers
* debug group classes

---

## Text Mapping Is Correct

The following mappings must be verified:

```txt
TODO → status-tag
2025-05-29 → due-date
Alice_42 → assigned-user
```

The tests must verify:

* exact text ranges
* not merely class existence

---

# Boilerplate Configuration

## package.json

```json
{
  "scripts": {
    "test": "vitest"
  }
}
```

---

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
```

---

# Future Testing Directions

Not part of current implementation:

* settings UI testing
* performance testing
* incremental updates
* editor lifecycle testing
* live updates
* overlapping regex rules
* invalid regex handling
* async update ordering
* persistence validation

These are intentionally deferred.

---

# Current Success Criteria

Phase 1 is successful when:

1. exactly one line matches
2. all capture groups are extracted correctly
3. all false positives are rejected
4. semantic classes render correctly
5. debug classes render correctly
6. settings successfully alter rendered output

No additional scope should be added before these are stable.
