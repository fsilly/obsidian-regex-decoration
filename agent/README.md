# Agent Guide — Regex Decoration Plugin

## Required reading order

When assigned a task in this repo, read these files **in order** before starting work:

1. **`agent/manifest.md`** — Project overview, architecture, data flow, current status. Start here.
2. **`agent/AGENTS.md`** — Coding conventions, security rules, common task patterns.
3. **`agent/todos/<your-task-file>`** — Your specific task assignment and checklist.
4. **`agent/instructions/<your-task-file>`** — Detailed instructions for your task.
5. **`agent/documents/CM6-components.md`** — CodeMirror 6 internals reference (if your task involves CM6).
6. **`agent/memories/regex-decoration-build-001.md`** — Build session notes and known issues (read before touching the plugin core).

## Folder layout

```
agent/
├── README.md            ← This file
├── AGENTS.md            → Project conventions (coding, security, UX)
├── manifest.md          → Project overview, architecture, status
├── documents/
│   └── CM6-components.md → CM6 reference (decorations, widgets, gutters)
├── memories/
│   └── regex-decoration-build-001.md → Build session notes, failure analysis
├── instructions/        → Detailed per-task instructions
│   ├── settings-testing.md
│   └── code-mirror-testing.md
└── todos/               → Per-task checklists
    ├── settings-testing-TODOS.md
    └── code-mirror-testing-TODOS.md
```

## Running tests

Tests use Vitest with jsdom. Run them from the project root:

```bash
# Via npm (recommended — picks up the correct config):
npm test

# Or directly with npx:
npx vitest run --config tests/vitest.config.ts

# Watch mode during development:
npx vitest --config tests/vitest.config.ts
```

The config lives at `tests/vitest.config.ts` (not root), so `--config` is required when using `npx vitest` directly. The `npm test` script already includes it.

## Key commands

| Command | Action |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | esbuild watch mode |
| `npm run build` | TypeScript check + esbuild production bundle |
| `npm test` | Run vitest test suite |
| `npm run lint` | ESLint check |

## Agent conventions

- Do not commit `main.js`, `node_modules/`, or other build artifacts.
- Keep `main.ts` minimal — delegate logic to separate modules.
- Use `registerEditorExtension()` for CM6 integration.
- Use `loadData()`/`saveData()` for settings persistence.
- Prefer `async/await`, handle errors gracefully.
