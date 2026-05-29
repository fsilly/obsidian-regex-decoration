# Regex Decoration — Obsidian Plugin

## What it does

Regex Decoration is an Obsidian plugin that lets users define custom regex patterns and associate them with CSS class names. It scans the editor's markdown content for matches and applies CSS class decorations inline — without modifying the underlying text. This provides visual highlighting/coloring of arbitrary text patterns directly in Obsidian's editor (CodeMirror 6).

It works with regex **groups**: the user configures a regex pattern (with groups) and a list of CSS classes. The plugin maps each group to its corresponding class and applies the style accordingly.

## Features

- **User-defined decoration rules**: In the plugin settings tab, users can add, edit, and remove decoration rules. Each rule consists of a regex pattern and CSS class names.
- **Custom CSS injection**: A textarea in settings allows users to write arbitrary CSS that gets injected into the document via a `<style>` element (with proper lifecycle cleanup).
- **Live decoration updates**: Decorations rebuild when settings change, the editor document changes, or the active leaf changes (tab switching).
- **Non-destructive styling**: Uses CodeMirror 6's `Decoration.mark()` — the markdown text remains fully editable, selectable, searchable, and visible.
- **Zero network calls**: Fully local/offline operation.

## Technical architecture

### Source files

| File | Responsibility |
|---|---|
| `src/main.ts` | Plugin lifecycle, settings persistence, custom CSS injection, decoration refresh |
| `src/settings.ts` | Settings interface (`DecorationItem`, `RegexDecorationSettings`), defaults, full settings tab UI |
| `src/decoration.ts` | CodeMirror 6 ViewPlugin, decoration builder, `StateEffect` for external triggers |

### Data flow

```
User edits settings (settings.ts)
  → plugin.settings.decorations[] updated
  → main.ts: updateDecorations()
    → setDecorations(updatedArray)         // updates module-level state
    → dispatch(forceDecorationEffect)       // triggers CM6 rebuild
      → decoration.ts: ViewPlugin.update()
        → buildDecorations(view, currentDecorations)
          → for each DecorationItem:
              new RegExp(regex, "gd")
              → builder.add(from, to, Decoration.mark({class: cssClasses}))
            → CM6 renders decorated spans with user CSS classes
```

### Key interfaces

```typescript
interface DecorationItem {
  regex: string;       // e.g. "(TODO|FIXME):(.*)"
  cssClasses: string;  // e.g. "todo-highlight urgent"
}

interface RegexDecorationSettings {
  decorations: DecorationItem[];
  customCss: string;
}
```

### CM6 integration details

- Uses `registerEditorExtension()` to inject a `ViewPlugin` derived from `ViewPlugin.fromClass()` with a `decorations` provider.
- A custom `StateEffect<null>` (`forceDecorationEffect`) allows external code to trigger a decoration rebuild by dispatching an effect on the editor view.
- Module-level mutable array `currentDecorations` (updated via `setDecorations()`) so the ViewPlugin closure always reads latest settings without needing a `Compartment`/reconfiguration.
- Regex uses `"gd"` flags (global + `d` indices) for forward compatibility with RegExp match indices.
- Rebuilds trigger on: `docChanged` and `forceDecorationEffect`.

### Settings persistence

- `loadData()` / `saveData()` via Obsidian's Plugin API.
- Data stored in `data.json` at plugin root (gitignored).

### Custom CSS

- Injected as a `<style id="regex-decoration-custom-css">` element into `<head>`.
- Cleaned up in `onunload()` via `styleEl.remove()`.

## Build & development

| Command | Action |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | esbuild watch mode with inline sourcemaps |
| `npm run build` | TypeScript type-check + esbuild production bundle |
| `npm run lint` | ESLint with typescript-eslint + obsidianmd plugin |

Stack: TypeScript → esbuild → `main.js` (CJS bundle, ES2018 target).

External dependencies (bundler-external): `obsidian`, `@codemirror/state`, `@codemirror/view`, `@codemirror/*`, `@lezer/*`, `electron`.

## Current status

The plugin is **structurally complete but decorations are not rendering**. Known issues:

1. `console.debug()` logs may not appear due to browser console log-level filtering.
2. `registerEditorExtension()` timing may need adjustment — must be called early in `onload()`.
3. `(editor as any).cm` internal API may not be the correct path to access the CM6 view.
4. `forceDecorationEffect` dispatch may not be reaching the ViewPlugin.
5. Regex with `"gd"` flags needs verification — some engines may not support the `d` flag.

## Commands

Currently **no user-facing commands** (`this.addCommand()` not used). The plugin operates entirely through its settings tab and automatic editor decoration engine.

## Project files

```
.editorconfig
.envrc
.gitignore
.npmrc
AGENTS.md                  → agent conventions (now in agent/)
LICENSE
README.md                  → generic sample plugin README (not customized)
data.json                  → runtime settings (gitignored)
esbuild.config.mjs
eslint.config.mts
flake.lock
flake.nix
main.js                    → bundled output (gitignored)
mainfest.json              → plugin metadata
package.json
styles.css                 → plugin stylesheet
tsconfig.json
version-bump.mjs
versions.json
src/
  main.ts
  settings.ts
  decoration.ts
agent/
  manifest.md              ← you are here
  AGENTS.md                → agent conventions
  documents/
    CM6-components.md      → CM6 architecture reference
  memories/
    regex-decoration-build-001.md  → build session notes
  todos/                   → per-agent task files
.github/
  workflows/
    lint.yml               → CI: build + lint on Node 20.x/22.x
```

## Agent conventions

- Read `agent/manifest.md` first for project overview.
- Check `agent/todos/` for per-agent task files.
- See `agent/AGENTS.md` for project conventions (coding style, security, etc.).
- See `agent/documents/CM6-components.md` for CM6 internals reference.
- See `agent/memories/` for build session notes and known issues.
