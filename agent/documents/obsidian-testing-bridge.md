

# Obsidian Plugin Development and Testing with the New CLI

## Executive Summary

The modern Obsidian CLI transforms Obsidian from a manually tested desktop application into a scriptable development and testing environment.

Historically, Obsidian plugin development relied heavily on:

* Rebuilding plugins
* Reloading Obsidian manually
* Opening DevTools
* Inspecting DOM elements
* Watching console logs
* Manual regression testing

The new CLI introduces automation primitives that allow developers, CI systems, and AI coding agents to interact directly with a running Obsidian instance.

The result is not a traditional testing framework, but a collection of automation building blocks that can be combined into repeatable testing workflows.

The emerging ecosystem pattern is:

Build → Reload → Execute Code → Inspect DOM → Capture Screenshot → Check Errors

This approach is becoming the closest thing the Obsidian ecosystem currently has to end-to-end plugin testing.

---

# Goals of the CLI

The CLI serves multiple purposes:

## Development

Rapid plugin iteration without restarting Obsidian.

## Debugging

Inspect DOM, CSS, console output, runtime state, and errors.

## Integration Testing

Verify plugins against a real running Obsidian instance.

## Visual Regression Testing

Capture screenshots and compare output.

## Agentic Workflows

Allow coding agents and automation systems to modify, reload, test, inspect, and validate plugins automatically.

---

# Core Philosophy

The CLI does not replace Obsidian.

Instead, it exposes automation hooks into a live Obsidian instance.

Think of it as:

Obsidian + Remote Control API

rather than:

Testing Framework

The CLI gives access to:

* Plugin lifecycle
* Runtime JavaScript execution
* DOM inspection
* CSS inspection
* Screenshots
* Console logs
* Error collection
* Chrome DevTools Protocol

These capabilities can be composed into higher-level testing systems.

---

# Primary Development Loop

Most plugin developers use:

```bash
npm run dev
```

or:

```bash
esbuild --watch
```

to continuously rebuild their plugin.

After each build:

```bash
obsidian plugin:reload id=my-plugin
```

is executed.

Typical flow:

```text
Edit code
↓
Build
↓
Reload plugin
↓
Verify behavior
↓
Repeat
```

Many developers automate reloads after successful builds.

Example:

```bash
npm run build && obsidian plugin:reload id=my-plugin
```

---

# Plugin Lifecycle Automation

Reload plugin:

```bash
obsidian plugin:reload id=my-plugin
```

Purpose:

* Avoid restarting Obsidian
* Reload modified plugin code
* Enable rapid development loops

Common workflow:

```bash
watch build
↓
reload plugin
↓
verify behavior
```

---

# Runtime Code Execution

One of the most powerful capabilities:

```bash
obsidian eval code="..."
```

Executes JavaScript inside the running Obsidian process.

Examples:

```bash
obsidian eval code="
app.vault.getFiles().length
"
```

```bash
obsidian eval code="
app.workspace.getActiveFile()
"
```

```bash
obsidian eval code="
app.plugins.plugins['my-plugin']
"
```

Because code executes inside Obsidian, developers gain access to:

```js
app
app.workspace
app.vault
app.plugins
app.metadataCache
```

This effectively turns Obsidian into a programmable test target.

---

# Runtime Plugin Control

Plugins can be controlled through eval.

Disable plugin:

```js
app.plugins.disablePlugin("my-plugin")
```

Enable plugin:

```js
app.plugins.enablePlugin("my-plugin")
```

Reload manually:

```js
app.plugins.disablePlugin("my-plugin")
app.plugins.enablePlugin("my-plugin")
```

Useful for:

* Integration tests
* State reset
* Failure recovery
* Automated validation

---

# DOM Inspection

CLI DOM inspection enables testing without opening DevTools.

Query DOM:

```bash
obsidian dev:dom selector=".my-widget"
```

Extract text:

```bash
obsidian dev:dom selector=".my-widget" text
```

Possible validations:

* Element exists
* Correct text content
* Correct classes
* Correct attributes
* Widget rendered successfully

Example:

```bash
obsidian dev:dom selector=".status-widget" text
```

Expected result:

```text
Done
```

This becomes a lightweight assertion mechanism.

---

# CSS Inspection

Inspect applied styles:

```bash
obsidian dev:css selector=".my-widget"
```

Useful for:

* Decoration styling
* Theme compatibility
* Custom views
* Widget rendering
* Markdown post-processors

Developers can identify:

* Applied CSS rules
* CSS source files
* Style conflicts
* Theme overrides

---

# Screenshot Automation

Capture current Obsidian UI:

```bash
obsidian dev:screenshot path=result.png
```

Typical uses:

## Visual Regression Testing

Compare:

```text
Expected Screenshot
vs
Actual Screenshot
```

## Theme Testing

Verify compatibility across themes.

## Widget Validation

Confirm decorations appear correctly.

## Rendering Verification

Check markdown output visually.

Pipeline example:

```bash
build
reload
open test note
capture screenshot
compare image
```

---

# Console Inspection

Retrieve logs:

```bash
obsidian dev:console
```

Filter:

```bash
obsidian dev:console level=error
```

Clear:

```bash
obsidian dev:console clear
```

Useful for:

* Startup failures
* Widget errors
* Async exceptions
* Plugin initialization issues

---

# Runtime Error Collection

Inspect captured exceptions:

```bash
obsidian dev:errors
```

Clear:

```bash
obsidian dev:errors clear
```

Useful when debugging failures in:

```ts
onload()
update()
destroy()
toDOM()
```

Enables automated error detection.

---

# Chrome DevTools Protocol Integration

CLI exposes access to Electron debugging capabilities.

Enable debugging:

```bash
obsidian dev:debug on
```

Execute CDP operations:

```bash
obsidian dev:cdp method=...
```

Potential capabilities:

* Automated UI inspection
* Performance profiling
* DOM analysis
* Screenshot generation
* Browser-style testing

This moves Obsidian closer to browser automation platforms.

---

# CodeMirror Decoration Testing

The largest testing challenge for many plugins.

Common decoration types:

```ts
Decoration.mark()
Decoration.widget()
Decoration.replace()
```

Typical architecture:

```ts
StateField<DecorationSet>
```

or

```ts
ViewPlugin
```

Developers must verify:

* Decorations appear
* Decorations disappear
* Decorations update
* Decorations map correctly after edits

---

# StateField vs ViewPlugin

Testing often focuses on selecting the correct architecture.

## ViewPlugin

Best for:

* Viewport-only decorations
* Performance-sensitive rendering

Test scenarios:

* Scrolling
* Viewport changes
* Large notes

## StateField

Best for:

* Layout-affecting decorations
* Block widgets
* Global document decorations

Test scenarios:

* Document edits
* Undo/redo
* Position mapping
* Large file changes

---

# Widget Lifecycle Testing

Widgets commonly implement:

```ts
class MyWidget extends WidgetType
```

Key methods:

```ts
toDOM()
eq()
ignoreEvent()
destroy()
```

Testing goals:

## toDOM()

Did widget render?

## eq()

Is DOM reused efficiently?

## destroy()

Are resources cleaned up?

Common bugs:

* Duplicate widgets
* Memory leaks
* Stale event handlers
* Detached DOM nodes

---

# Decoration Mapping Validation

One of the hardest problems.

Example:

Before:

```md
Task A
Task B
```

Widget attached to:

```md
Task B
```

User inserts:

```md
New Line
```

Expected:

Widget remains attached to Task B.

Developers test:

* Insertions
* Deletions
* Undo
* Redo
* Paste
* Drag operations

Goal:

Verify DecorationSet mapping remains correct.

---

# MatchDecorator Testing

Many modern plugins use:

```ts
new MatchDecorator(...)
```

Example pattern:

```text
((something))
```

Testing scenarios:

* Typing
* Deleting
* Rapid edits
* Large files
* Multiple matches

Validation:

* Decoration created
* Decoration updated
* Decoration removed

No stale decorations remain.

---

# Table Rendering Testing

A frequent source of bugs.

Tables in Live Preview are rendered differently.

Example:

```md
| A | B |
|---|---|
| X | Y |
```

Developers verify:

* Widget visibility
* Underlines
* Replace decorations
* Cursor behavior

Many decorations that work elsewhere fail inside tables.

Dedicated table testing is recommended.

---

# Unit Testing Strategy

Unit tests typically mock:

```ts
EditorView
EditorState
Vault
Workspace
MetadataCache
```

Tools:

* Jest
* Vitest

Good for:

* Business logic
* Parsing
* Data transformations

Poor for:

* Decorations
* Rendering
* UI behavior

---

# Integration Testing Strategy

Run real Obsidian.

Workflow:

```text
Build
↓
Reload
↓
Open note
↓
Run code
↓
Inspect DOM
↓
Capture screenshot
↓
Check logs
↓
Check errors
```

Benefits:

* Real editor
* Real rendering
* Real plugin lifecycle

Avoids extensive mocking.

---

# Agentic Development Workflow

The CLI is particularly useful for AI coding agents.

Example loop:

```text
Modify code
↓
Build
↓
Reload plugin
↓
Open test note
↓
Execute validation code
↓
Inspect DOM
↓
Capture screenshot
↓
Collect logs
↓
Collect errors
↓
Determine pass/fail
```

This allows autonomous debugging and validation.

---

# Example End-to-End Workflow

```bash
npm run build

obsidian plugin:reload id=my-plugin

obsidian eval code="
app.workspace.openLinkText(
  'Widget Test',
  '',
  false
);
"

obsidian dev:dom selector=".status-widget" text

obsidian dev:screenshot path=result.png

obsidian dev:console level=error

obsidian dev:errors
```

Validation goals:

* Plugin loads
* Widget exists
* Correct output rendered
* Screenshot matches expectation
* No console errors
* No runtime exceptions

---

# Current Ecosystem Reality

There is currently no universally adopted testing framework for Obsidian plugins comparable to:

* Playwright
* Cypress
* React Testing Library

Most developers use a combination of:

## Unit Tests

Mock APIs.

## Integration Tests

Real Obsidian instance.

## DOM Inspection

CLI queries.

## Screenshot Testing

Visual validation.

## Manual Verification

Still very common.

---

# Emerging Best Practice

The most mature workflow currently appears to be:

```text
Watch Build
↓
Reload Plugin
↓
Execute Runtime Code
↓
Inspect DOM
↓
Capture Screenshot
↓
Check Console
↓
Check Errors
↓
Repeat
```

This provides:

* Fast iteration
* Real application testing
* Runtime inspection
* Visual verification
* Error detection
* Automation-friendly workflows

without requiring a dedicated Obsidian testing framework.

---

# Future Direction

The CLI already exposes nearly all primitives required for a true testing framework.

Potential future abstractions:

```ts
await obsidian.reloadPlugin()

await obsidian.openNote("Test")

expect(
  await obsidian.dom(".status-widget").text()
).toBe("Done")

expect(
  await obsidian.errors()
).toHaveLength(0)
```

A higher-level wrapper around the CLI could eventually provide:

* Assertions
* Fixtures
* Test runners
* Snapshot testing
* Visual regression testing
* CI integration

The current CLI makes this possible even though the ecosystem has not yet standardized on a single solution.

Conclusion:

The Obsidian CLI is evolving from a note-opening utility into a complete automation layer for plugin development. For decoration-heavy plugins, widget systems, markdown rendering, and editor integrations, the dominant trend is shifting away from extensive mocks and toward testing against a real running Obsidian instance using CLI-driven inspection, validation, and automation.
