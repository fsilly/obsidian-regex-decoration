# Regex Decoration

An Obsidian plugin that highlights text in the editor using user-defined regex patterns and CSS classes.

Configure regex rules in the plugin settings — each rule defines a pattern and one or more CSS class names. Matching text gets decorated inline without modifying the underlying markdown.

## Quick start

```bash
npm install
npm run dev
```

Copy `main.js`, `manifest.json`, and `styles.css` to your vault's plugin directory and enable in **Settings → Community plugins**.

## Usage

1. Open **Settings → Regex Decoration**.
2. Add a decoration rule: enter a regex pattern and CSS class names.
3. Matching text in the editor is styled with your classes.
4. Optionally inject custom CSS via the settings textarea.

Example rule:
| Field | Value |
|---|---|
| Regex pattern | `(TODO\|FIXME):(.*)` |
| CSS classes | `todo-tag todo-note` |

## Development

| Command | Action |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Watch mode with esbuild |
| `npm run build` | TypeScript check + production bundle |
| `npm test` | Run test suite (Vitest + jsdom) |
| `npm run lint` | ESLint check |

Tests live in `tests/`. Run via `npm test` or directly:

```bash
npx vitest run --config tests/vitest.config.ts
```

## Architecture

The plugin uses CodeMirror 6's `Decoration.mark()` to apply CSS classes to matching text ranges. A `ViewPlugin` rebuilds decorations when the document changes or when settings are updated via a `StateEffect`.

```
Settings → regex parsing → match ranges → Decoration.mark() → styled editor
```

## Install from release

Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release. Place them in `VaultFolder/.obsidian/plugins/regex-decoration/` and enable the plugin.

## Compatibility

Requires Obsidian v1.5+ (uses `registerEditorExtension` and modern plugin API). Desktop and mobile.

## License

0-BSD
