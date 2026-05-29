import { RangeSetBuilder, StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { DecorationItem } from "./settings";

interface RegExpExecWithIndices extends RegExpExecArray {
  indices: Array<[number, number] | undefined>;
}

let currentDecorations: DecorationItem[] = [];
let debugMode = false;

export const forceDecorationEffect = StateEffect.define<null>();

export function setDecorations(d: DecorationItem[]) {
  console.debug("RegexDecoration: setDecorations", d);
  currentDecorations = d;
}

export function setDebugMode(v: boolean) {
  console.debug("RegexDecoration: setDebugMode", v);
  debugMode = v;
}

export function regexDecorationPlugin() {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        console.error("RegexDecoration: ViewPlugin constructor");
        this.decorations = buildDecorations(view, currentDecorations);
      }

      update(update: ViewUpdate) {
        if (update.docChanged) {
          console.error("RegexDecoration: doc changed, rebuilding");
          this.decorations = buildDecorations(update.view, currentDecorations);
          return;
        }

        for (const tr of update.transactions) {
          for (const e of tr.effects) {
            if (e.is(forceDecorationEffect)) {
              console.error("RegexDecoration: forceDecoration effect received, rebuilding");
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

  console.error("RegexDecoration: buildDecorations, doc length:", text.length, "decorations:", decorations.length, "debugMode:", debugMode);

  for (const item of decorations) {
    if (!item.regex) {
      console.debug("RegexDecoration:   skipping item without regex", item);
      continue;
    }
    if (!debugMode && !item.cssClasses) {
      console.debug("RegexDecoration:   skipping item without cssClasses (not in debug mode)", item);
      continue;
    }

    try {
      const regex = new RegExp(item.regex, "gd");
      console.debug("RegexDecoration:   regex", item.regex, "->", debugMode ? "DEBUG MODE" : item.cssClasses);
      let match: RegExpExecArray | null;

      while ((match = regex.exec(text)) !== null) {
        if (debugMode) {
          const indices = (match as RegExpExecWithIndices).indices;
          console.debug("RegexDecoration:     DEBUG match", match[0], "at", match.index, "indices:", indices);

          builder.add(
            match.index,
            match.index + match[0].length,
            Decoration.mark({ class: "regex-debug-outer" })
          );

          if (indices) {
            for (let i = 1; i < indices.length; i++) {
              const group = indices[i];
              if (group) {
                const [start, end] = group;
                console.debug("RegexDecoration:       group", i, "->", text.slice(start, end), "at", start + ":" + end);
                builder.add(start, end, Decoration.mark({ class: "regex-debug-group-" + i }));
              }
            }
          }
        } else {
          builder.add(
            match.index,
            match.index + match[0].length,
            Decoration.mark({ class: item.cssClasses })
          );
        }
      }
    } catch {
      console.debug("RegexDecoration:   invalid regex:", item.regex);
    }
  }

  const result = builder.finish();
  console.error("RegexDecoration: buildDecorations done, total ranges:", result.size);
  return result;
}
