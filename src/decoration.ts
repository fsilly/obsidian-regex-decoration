import { RangeSetBuilder, StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { extractCaptureGroups } from "./regex-utils";
import type { DebugMode, DecorationItem } from "./settings";

interface PendingDeco {
  from: number;
  to: number;
  value: Decoration;
}

interface RegExpExecWithIndices extends RegExpExecArray {
  indices: Array<[number, number] | undefined>;
}

let currentDecorations: DecorationItem[] = [];
let debugMode: DebugMode = "off";

export const forceDecorationEffect = StateEffect.define<null>();

export function setDecorations(d: DecorationItem[]) {
  currentDecorations = d;
}

export function setDebugMode(v: DebugMode) {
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
  const pending: PendingDeco[] = [];
  const isVerbose = debugMode === "verbose";
  const isSimple = debugMode === "simple";
  const showDebug = isVerbose || isSimple;

  for (const item of decorations) {
    if (!item.regex) continue;
    if (item.enabled === false) continue;

    const hasGroupClasses = item.groupClasses.some((c) => c.trim());
    const hasCssClasses = !!(item.cssClasses && item.cssClasses.trim());
    if (!showDebug && !hasGroupClasses && !hasCssClasses) continue;

    try {
      // Pass 1: /gm — full match ranges for cssClasses
      // In simple mode, no outer decoration is added
      if (hasCssClasses || isVerbose) {
        const regex = new RegExp(item.regex, "gm");
        regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          const fullFrom = match.index;
          const fullTo = fullFrom + match[0].length;

          const outerClasses: string[] = [];
          if (isVerbose) outerClasses.push("regex-debug-outer");
          if (hasCssClasses) outerClasses.push(item.cssClasses!.trim());
          if (outerClasses.length > 0) {
            pending.push({
              from: fullFrom,
              to: fullTo,
              value: Decoration.mark({
                class: outerClasses.join(" "),
                ...(isVerbose ? {
                  attributes: {
                    "data-rule": item.title || item.regex,
                    "data-regex": item.regex,
                  },
                } : {}),
              }),
            });
          }
        }
      }

      // Pass 2: /gdm — capture group ranges for groupClasses
      if (hasGroupClasses || showDebug) {
        const groupRegexTexts = extractCaptureGroups(item.regex);
        const regex = new RegExp(item.regex, "gdm");
        regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          const indices = (match as RegExpExecWithIndices).indices;
          if (!indices) continue;

          for (let i = 1; i < indices.length; i++) {
            const group = indices[i];
            const classForGroup = item.groupClasses[i - 1];
            if (group) {
              if (isVerbose) {
                const combinedClass = "regex-debug-group regex-debug-group-" + i
                  + (classForGroup && classForGroup.trim() ? " " + classForGroup.trim() : "");
                pending.push({
                  from: group[0],
                  to: group[1],
                  value: Decoration.mark({
                    class: combinedClass,
                    attributes: {
                      "data-rule": item.title || item.regex,
                      "data-group": String(i),
                      "data-group-regex": groupRegexTexts[i - 1] ?? "",
                    },
                  }),
                });
              } else if (isSimple) {
                pending.push({
                  from: group[0],
                  to: group[1],
                  value: Decoration.mark({
                    class: "regex-simple-group regex-simple-group-" + i,
                    attributes: {
                      "data-rule": item.title || item.regex,
                      "data-group": String(i),
                    },
                  }),
                });
              } else {
                if (classForGroup && classForGroup.trim()) {
                  pending.push({
                    from: group[0],
                    to: group[1],
                    value: Decoration.mark({ class: classForGroup.trim() }),
                  });
                }
              }
            }
          }
        }
      }
    } catch {
      // invalid regex, skip
    }
  }

  pending.sort((a, b) => a.from - b.from || a.to - b.to);
  const builder = new RangeSetBuilder<Decoration>();
  for (const r of pending) {
    builder.add(r.from, r.to, r.value);
  }
  return builder.finish();
}
