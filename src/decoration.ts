import { RangeSetBuilder, StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { DecorationItem } from "./settings";

let currentDecorations: DecorationItem[] = [];

export const forceDecorationEffect = StateEffect.define<null>();

export function setDecorations(d: DecorationItem[]) {
  currentDecorations = d;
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

  for (const item of decorations) {
    if (!item.regex || !item.cssClasses) continue;

    try {
      const regex = new RegExp(item.regex, "gd");
      let match: RegExpExecArray | null;

      while ((match = regex.exec(text)) !== null) {
        builder.add(
          match.index,
          match.index + match[0].length,
          Decoration.mark({ class: item.cssClasses })
        );
      }
    } catch {
      // Invalid regex, skip silently
    }
  }

  return builder.finish();
}
