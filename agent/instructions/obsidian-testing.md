# Obsidian CLI Integration Strategy for Existing CodeMirror Decoration Tests

## Goal

We already have an existing, mature CodeMirror test suite.

We do **not** want to:

* Rewrite tests for Obsidian.
* Maintain a second test suite.
* Duplicate assertions.

Instead, we want to execute the **same CodeMirror tests** against the **actual CodeMirror instance running inside Obsidian**.

The Obsidian CLI should be used as the orchestration and debugging layer.

---

# Core Principle

Keep a single source of truth.

```text
Shared Decoration Tests
        ↑
        |
   Test Adapter
    /      \
CM Test   Obsidian Test Harness
Runtime   Runtime
```

The decoration tests themselves remain unchanged.

Only the environment adapter changes.

---

# Why This Approach

The plugin uses:

* Obsidian
* CodeMirror
* Obsidian extensions
* Obsidian plugin lifecycle

Many decoration issues only appear inside a real Obsidian editor.

The objective is therefore:

> Run existing CodeMirror tests against the actual editor instance created by Obsidian.

---

# High-Level Pipeline

```text
Build Plugin
      ↓
Reload Plugin
      ↓
Open Test Document
      ↓
Run Existing Test Suite
      ↓
Collect Results
      ↓
Inspect Failures
      ↓
Capture Debug Artifacts
```

The Obsidian CLI is responsible for:

* plugin reloading
* test execution
* failure inspection
* screenshot capture
* DOM inspection
* error collection

---

# Required Obsidian CLI Capabilities

The implementation should leverage these CLI commands.

## Reload Plugin

Used after every build.

```bash
obsidian plugin:reload id=<plugin-id>
```

Purpose:

* reload modified plugin code
* avoid restarting Obsidian
* support watch-mode development

---

## Execute JavaScript Inside Obsidian

Primary mechanism.

```bash
obsidian eval code="..."
```

Purpose:

* invoke test runner
* query editor state
* collect results
* inspect decorations

This is the most important CLI capability.

All automated tests should be triggered through this mechanism.

---

## Collect Errors

```bash
obsidian dev:errors
```

Purpose:

* collect runtime exceptions
* fail CI on plugin errors
* gather diagnostics

---

## Inspect DOM

```bash
obsidian dev:dom selector="..."
```

Purpose:

* inspect rendered widgets
* inspect rendered decorations
* verify expected elements exist

Only needed when debugging rendering issues.

---

## Capture Screenshots

```bash
obsidian dev:screenshot path=<file>
```

Purpose:

* visual regression debugging
* failure artifacts

Screenshots are not primary assertions.

They are debugging artifacts.

---

# Plugin Test Bridge

A small bridge must be exposed inside the plugin.

Purpose:

* allow CLI execution of tests
* expose results to automation

Example responsibilities:

```text
runAllTests()

runSingleTest(testName)

getResults()

resetState()
```

Implementation details are flexible.

The only requirement is that the bridge is callable through:

```bash
obsidian eval
```

---

# Test Execution Model

The CLI should never contain decoration assertions.

Assertions remain inside the existing CodeMirror tests.

The CLI only orchestrates execution.

Conceptually:

```text
CLI
 ↓
eval()
 ↓
Plugin Test Bridge
 ↓
Existing CM Test Suite
 ↓
Results
```

---

# Recommended Execution Flow

## Step 1

Build plugin.

```text
build
```

---

## Step 2

Reload plugin.

```text
obsidian plugin:reload
```

---

## Step 3

Open required test note.

Can be done through:

* plugin helper
* workspace API
* test harness

The test note should contain the fixture content expected by the existing tests.

---

## Step 4

Execute tests.

```text
obsidian eval
```

Invokes:

```text
runAllTests()
```

or

```text
runTest(name)
```

inside Obsidian.

---

## Step 5

Collect structured results.

Example shape:

```json
{
  "passed": 128,
  "failed": 2,
  "failures": [...]
}
```

Results should be machine-readable.

---

## Step 6

Query runtime errors.

```text
obsidian dev:errors
```

Any unexpected error should fail the run.

---

## Step 7

Capture debugging artifacts when failures occur.

Potential artifacts:

```text
screenshot
DOM dump
editor state dump
decoration dump
console errors
```

---

# Test Vault Strategy

Maintain a dedicated vault.

Example:

```text
test-vault/

fixtures/
  inline.md
  nested.md
  overlapping.md
  unicode.md
  large-file.md
  edge-cases.md
```

Each fixture corresponds to existing test scenarios.

Benefits:

* deterministic execution
* reproducible bugs
* stable CI

---

# Editor State Is the Primary Assertion Layer

Do not use screenshots as correctness tests.

Preferred confidence ranking:

```text
1. Existing CodeMirror assertions
2. Live editor state inspection
3. DOM inspection
4. Screenshot comparison
```

The actual source of truth is:

```text
CodeMirror state
DecorationSet
Decoration ranges
Widgets
Marks
State fields
```

These should be validated through the existing test suite.

---

# What the Existing Tests Should Run Against

The tests must execute against:

```text
Actual Obsidian editor
Actual CodeMirror instance
Actual plugin extensions
Actual Obsidian lifecycle
```

Not:

```text
Mocks
Fake editor
Synthetic decoration objects
```

The value of the integration is validating behavior in the real environment.

---

# CI Flow

```text
Build Plugin
      ↓
Reload Plugin
      ↓
Open Fixture
      ↓
Run Existing CM Tests
      ↓
Collect Results
      ↓
Check dev:errors
      ↓
Generate Artifacts On Failure
      ↓
Pass / Fail
```

---

# Responsibilities

## Existing CodeMirror Test Suite

Responsible for:

* decoration assertions
* state assertions
* transaction assertions
* edge cases
* correctness

No changes should be required.

---

## Plugin Test Bridge

Responsible for:

* exposing execution entrypoints
* loading fixtures
* returning results

---

## Obsidian CLI

Responsible for:

* reloading plugin
* invoking tests
* collecting diagnostics
* generating artifacts

---

# Final Objective

The desired architecture is:

```text
Existing CodeMirror Tests
          ↓
   Obsidian Test Bridge
          ↓
      obsidian eval
          ↓
     Real Obsidian
          ↓
     Real CodeMirror
```

The Obsidian CLI is used as a plugin-development automation framework, not as a testing framework itself.

Its role is to:

* load the plugin,
* execute the existing tests inside Obsidian,
* collect failures,
* provide debugging capabilities,

while preserving a single shared CodeMirror test suite.
