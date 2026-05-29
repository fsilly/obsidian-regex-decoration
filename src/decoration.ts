import { RangeSetBuilder, StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import type { DecorationItem } from "./settings";

interface RegExpExecWithIndices extends RegExpExecArray {
  indices: Array<[number, number] | undefined>;
}

let currentDecorations: DecorationItem[] = [];
let debugMode = false;

export const forceDecorationEffect = StateEffect.define<null>();

export function setDecorations(d: DecorationItem[]) {
  currentDecorations = d;
}

export function setDebugMode(v: boolean) {
  debugMode = v;
}

export function regexDecorationPlugin() {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildDecorations(view, currentDecorations);
      }

      update(update: ViewUpdate) {
        if (update.docChanged) {
          this.decorations = buildDecorations(update.view, currentDecorations);
          return;
        }

        for (const tr of update.transactions) {
          for (const e of tr.effects) {
            if (e.is(forceDecorationEffect)) {
              this.decorations = buildDecorations(update.view, currentDecorations);
              return;
            }
          }
        }
      }
    },
    { decorations: (v) => v.decorations }
  );
}

function buildDecorations(view: EditorView, decorations: DecorationItem[]): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const text = view.state.doc.toString();
  const lines = text.split("\n");

  let lineStartOffset = 0;

  for (const line of lines) {
    for (const item of decorations) {
      if (!item.regex) continue;

      const hasGroupClasses = item.groupClasses.some((c) => c.trim());
      if (!debugMode && !hasGroupClasses) continue;

      try {
        const regex = new RegExp(item.regex, "gd");
        let match: RegExpExecArray | null;

        regex.lastIndex = 0;
        while ((match = regex.exec(line)) !== null) {
          const indices = (match as RegExpExecWithIndices).indices;
          const fullFrom = lineStartOffset + match.index;
          const fullTo = lineStartOffset + match.index + match[0].length;

          if (debugMode) {
            builder.add(fullFrom, fullTo, Decoration.mark({ class: "regex-debug-outer" }));
            if (indices) {
              for (let i = 1; i < indices.length; i++) {
                const group = indices[i];
                if (group) {
                  builder.add(
                    lineStartOffset + group[0],
                    lineStartOffset + group[1],
                    Decoration.mark({ class: "regex-debug-group-" + i })
                  );
                }
              }
            }
          }

          if (indices) {
            for (let i = 1; i < indices.length; i++) {
              const group = indices[i];
              const classForGroup = item.groupClasses[i - 1];
              if (group && classForGroup && classForGroup.trim()) {
                builder.add(
                  lineStartOffset + group[0],
                  lineStartOffset + group[1],
                  Decoration.mark({ class: classForGroup.trim() })
                );
              }
            }
          }
        }
      } catch {
        // invalid regex, skip
      }
    }

    lineStartOffset += line.length + 1;
  }

  return builder.finish();
}
