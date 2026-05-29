import { RangeSetBuilder, StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { extractCaptureGroups } from "./regex-utils";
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

function addMatch(
  builder: RangeSetBuilder<Decoration>,
  match: RegExpExecArray,
  item: DecorationItem,
  groupRegexTexts: string[],
  offset: number,
): void {
  const indices = (match as RegExpExecWithIndices).indices;
  const fullMatch = indices[0];
  if (!fullMatch) return;
  const fullFrom = offset + fullMatch[0];
  const fullTo = offset + fullMatch[1];

  if (debugMode) {
    builder.add(fullFrom, fullTo, Decoration.mark({
      class: "regex-debug-outer",
      attributes: {
        "data-rule": item.title || item.regex,
        "data-regex": item.regex,
      },
    }));
    if (indices) {
      for (let i = 1; i < indices.length; i++) {
        const group = indices[i];
        if (group) {
          builder.add(offset + group[0], offset + group[1], Decoration.mark({
            class: "regex-debug-group regex-debug-group-" + i,
            attributes: {
              "data-rule": item.title || item.regex,
              "data-group": String(i),
              "data-group-regex": groupRegexTexts[i - 1] ?? "",
            },
          }));
        }
      }
    }
  }

  if (indices) {
    for (let i = 1; i < indices.length; i++) {
      const group = indices[i];
      const classForGroup = item.groupClasses[i - 1];
      if (group && classForGroup && classForGroup.trim()) {
        builder.add(offset + group[0], offset + group[1], Decoration.mark({ class: classForGroup.trim() }));
      }
    }
  }
}

function buildDecorations(view: EditorView, decorations: DecorationItem[]): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const text = view.state.doc.toString();

  for (const item of decorations) {
    if (!item.regex) continue;

    const hasGroupClasses = item.groupClasses.some((c) => c.trim());
    if (!debugMode && !hasGroupClasses) continue;

    try {
      const groupRegexTexts = extractCaptureGroups(item.regex);
      const isMultiLine = item.regex.includes("\\n");

      if (isMultiLine) {
        console.log("[regex-deco] Text length:", text.length, "regex:", item.regex);
        const regex = new RegExp(item.regex, "gd");
        regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        let count = 0;
        while ((match = regex.exec(text)) !== null) {
          const mi = (match as RegExpExecWithIndices).indices;
          console.log("[regex-deco] Found match groups:", mi.map((i) => i && text.slice(i[0], i[1])));
          addMatch(builder, match, item, groupRegexTexts, 0);
          count++;
        }
        console.log("[regex-deco] Total matches:", count);
      } else {
        const lines = text.split("\n");
        let lineStartOffset = 0;
        for (const line of lines) {
        const regex = new RegExp(item.regex, "gdm");
          regex.lastIndex = 0;
          let match: RegExpExecArray | null;
          while ((match = regex.exec(line)) !== null) {
            addMatch(builder, match, item, groupRegexTexts, lineStartOffset);
          }
          lineStartOffset += line.length + 1;
        }
      }
    } catch {
      // invalid regex, skip
    }
  }

  return builder.finish();
}
