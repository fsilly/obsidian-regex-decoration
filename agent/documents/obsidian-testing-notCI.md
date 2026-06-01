

# Obsidian Plugin Testing Strategy Review

## Context

An Obsidian plugin already contained a comprehensive Vitest test suite using a locally instantiated CodeMirror environment.

A contributor added an additional test file of approximately 500 lines whose purpose was to repeat many of the same behavioral tests against a live Obsidian instance.

The justification provided was:

> "It takes too long to run in the actual tests folder and it won't pass CI because it needs a live instance of Obsidian."

This prompted a review of whether the duplication was technically necessary and whether Vitest provides mechanisms to separate CI-safe tests from developer-only integration tests.

---

# Goal

Validate plugin behavior in two environments:

1. Unit / Component Environment

   * Vitest
   * Local CodeMirror instance
   * Fast execution
   * CI-compatible

2. Real Integration Environment

   * Running Obsidian instance
   * Real plugin lifecycle
   * Real editor interactions
   * Developer validation
   * Not suitable for CI

The objective is to gain confidence that plugin behavior works both in isolation and inside actual Obsidian.

---

# Main Difficulty

The plugin depends on behavior that may differ between:

* Standalone CodeMirror
* Embedded CodeMirror inside Obsidian

Certain interactions can only be validated against a real Obsidian environment.

Examples:

* Editor state synchronization
* Workspace interactions
* Obsidian plugin lifecycle
* Vault operations
* Event timing
* Editor view management

As a result, some level of integration testing is justified.

---

# Architectural Question

The concern is not:

> "Should we test against a live Obsidian instance?"

The concern is:

> "Should we duplicate existing test scenarios to do it?"

These are different questions.

Running tests in a second environment is often valuable.

Duplicating hundreds of lines of assertions is usually not.

---

# Existing Approach

## Unit Tests

```text
Vitest
 └── Local CodeMirror
      └── Assertions
```

## Added Integration Tests

```text
Live Obsidian
 └── Real Editor
      └── Same Assertions
```

Result:

```text
Test Logic A
Test Logic B
Test Logic C
...
```

appears twice.

This creates maintenance risk.

---

# Problems With Duplication

## Multiple Sources of Truth

When behavior changes:

```text
Update Unit Test
Forget Integration Test
```

or

```text
Update Integration Test
Forget Unit Test
```

The suites diverge.

---

## Increased Maintenance Cost

Every new scenario requires:

```text
Implementation
+
Unit Test
+
Integration Copy
```

instead of:

```text
Implementation
+
Reusable Scenario
```

---

## Review Complexity

Reviewers must determine whether:

* Logic changed
* Environment setup changed
* Assertions changed

when many lines are duplicated.

---

# Preferred Architecture

Separate:

## Test Scenarios

The behavior being validated.

Example:

```ts
insertText();
expect(result).toEqual(...);
```

## Environment Harness

The implementation details needed to execute the scenario.

Example:

```ts
createVitestHarness();
createObsidianHarness();
```

---

# Recommended Structure

## Shared Test Suite

```ts
export function runEditorBehaviorSuite(
    harness: EditorHarness
) {
    test("insert text", () => {
        ...
    });

    test("replace selection", () => {
        ...
    });

    test("move cursor", () => {
        ...
    });
}
```

---

## Vitest Execution

```ts
runEditorBehaviorSuite(
    createVitestHarness()
);
```

---

## Obsidian Execution

```ts
runEditorBehaviorSuite(
    createObsidianHarness()
);
```

Result:

```text
Behavior Definitions
      ↓
Reusable
      ↓
Multiple Environments
```

instead of duplicated assertions.

---

# CI Concern

The argument presented was:

> "It can't be in the tests folder because CI would fail."

This is not a limitation of Vitest.

Vitest supports separation of:

* Unit tests
* Integration tests
* Slow tests
* Developer-only tests

within the same repository.

---

# How To Separate CI and Non-CI Tests

## Option 1: Separate Projects

```ts
projects: [
  {
    test: {
      name: "unit",
      include: ["tests/**/*.test.ts"]
    }
  },
  {
    test: {
      name: "obsidian",
      include: ["dev-tests/**/*.test.ts"]
    }
  }
]
```

---

## Commands

CI:

```bash
npm test
```

Developer:

```bash
npm run test:obsidian
```

Everything:

```bash
npm run test:all
```

---

# Suggested Repository Structure

```text
src/

tests/
 ├── editor.test.ts
 ├── parser.test.ts

dev-tests/
 ├── obsidian-editor.test.ts
 └── obsidian-workspace.test.ts
```

or

```text
tests/
 ├── unit/
 └── integration/
```

depending on project preference.

---

# Most Complex Part

The difficult part is not test execution.

The difficult part is creating a reusable abstraction layer.

Example:

```ts
interface EditorHarness {
    insertText(text: string): Promise<void>;
    getContent(): Promise<string>;
    getCursor(): Promise<Cursor>;
}
```

Vitest implementation:

```ts
class VitestHarness
    implements EditorHarness
{
    ...
}
```

Obsidian implementation:

```ts
class ObsidianHarness
    implements EditorHarness
{
    ...
}
```

The same behavioral suite can then execute against both.

This removes assertion duplication while preserving environment coverage.

---

# Execution Flow

## CI Flow

```text
Push
 ↓
Vitest
 ↓
Local CodeMirror
 ↓
Fast Feedback
 ↓
Pass / Fail
```

---

## Developer Validation Flow

```text
Launch Obsidian
 ↓
Load Plugin
 ↓
Run Integration Suite
 ↓
Validate Real Behavior
 ↓
Pass / Fail
```

---

# Final Assessment

## Reasonable

* Testing against real Obsidian
* Keeping live-instance tests out of CI
* Maintaining a dedicated integration suite

## Questionable

* Repeating hundreds of lines of existing test logic
* Creating multiple copies of the same assertions
* Using CI incompatibility as justification for duplication

## Recommended Direction

Maintain:

```text
One set of behaviors
```

and execute them through:

```text
Multiple harnesses
```

using:

```text
Vitest Project Separation
```

for:

```text
CI Tests
Developer Integration Tests
```

This preserves real-world validation while minimizing maintenance cost and reducing the likelihood of test suite divergence.
