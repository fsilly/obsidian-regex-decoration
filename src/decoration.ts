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
        this.decorations = buildDecorations(update.view, currentDecorations);
      }
    },
    { decorations: (v) => v.decorations }
  );
}

function buildDecorations(view: EditorView, decorations: DecorationItem[]): DecorationSet {
  const text = view.state.doc.toString();
  const pending: Array<[number, number, Decoration]> = [];

  for (const item of decorations) {
    if (!item.regex) continue;
    if (item.enabled === false) continue;

    const hasGroupClasses = item.groupClasses.some((c) => c.trim());
    const hasCssClasses = !!(item.cssClasses && item.cssClasses.trim());
    if (!debugMode && !hasGroupClasses && !hasCssClasses) continue;

    try {
      const groupRegexTexts = extractCaptureGroups(item.regex);
      const regex = new RegExp(item.regex, "gdm");
      regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const indices = (match as RegExpExecWithIndices).indices;
        const fullMatch = indices[0];
        if (!fullMatch) continue;
        const fullFrom = fullMatch[0];
        const fullTo = fullMatch[1];

        if (indices) {
          for (let i = 1; i < indices.length; i++) {
            const group = indices[i];
            const classForGroup = item.groupClasses[i - 1];
            if (group) {
              if (debugMode) {
                const combinedClass = "regex-debug-group regex-debug-group-" + i
                  + (classForGroup && classForGroup.trim() ? " " + classForGroup.trim() : "");
                pending.push([group[0], group[1], Decoration.mark({
                  class: combinedClass,
                  attributes: {
                    "data-rule": item.title || item.regex,
                    "data-group": String(i),
                    "data-group-regex": groupRegexTexts[i - 1] ?? "",
                  },
                })]);
              } else {
                if (classForGroup && classForGroup.trim()) {
                  pending.push([group[0], group[1], Decoration.mark({ class: classForGroup.trim() })]);
                }
              }
            }
          }
        }

        const outerClasses: string[] = [];
        if (debugMode) outerClasses.push("regex-debug-outer");
        if (hasCssClasses) outerClasses.push(item.cssClasses!.trim());
        if (outerClasses.length > 0) {
          pending.push([fullFrom, fullTo, Decoration.mark({
            class: outerClasses.join(" "),
            ...(debugMode ? {
              attributes: {
                "data-rule": item.title || item.regex,
                "data-regex": item.regex,
              },
            } : {}),
          })]);
        }
      }
    } catch {
      // invalid regex, skip
    }
  }

  pending.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const builder = new RangeSetBuilder<Decoration>();
  for (const [from, to, value] of pending) {
    builder.add(from, to, value);
  }
  const set = builder.finish();

  return set;
}
