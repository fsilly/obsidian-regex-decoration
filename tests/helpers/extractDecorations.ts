import type { DecorationItem } from "../../src/settings";

export interface CaptureGroupInfo {
  groupIndex: number;
  text: string;
  from: number;
  to: number;
}

export interface DecorationInfo {
  from: number;
  to: number;
  cssClass: string;
  captures: CaptureGroupInfo[];
}

export function extractDecorations(
  text: string,
  items: DecorationItem[],
  debug: boolean,
): DecorationInfo[] {
  const results: DecorationInfo[] = [];
  const lines = text.split("\n");
  let lineStartOffset = 0;

  for (const line of lines) {
    for (const item of items) {
      if (!item.regex) continue;
      if (!debug && !item.cssClasses) continue;

      try {
        const regex = new RegExp(item.regex, "gd");
        let match: RegExpExecArray | null;

        while ((match = regex.exec(line)) !== null) {
          const fullFrom = lineStartOffset + match.index;
          const fullTo = lineStartOffset + match.index + match[0].length;

          if (debug) {
            const captures: CaptureGroupInfo[] = [];
            const indices = (match as RegExpExecArray & { indices: Array<[number, number] | undefined> }).indices;

            if (indices) {
              for (let i = 1; i < indices.length; i++) {
                const group = indices[i];
                if (group) {
                  captures.push({
                    groupIndex: i,
                    text: line.slice(group[0], group[1]),
                    from: lineStartOffset + group[0],
                    to: lineStartOffset + group[1],
                  });
                }
              }
            }

            results.push({
              from: fullFrom,
              to: fullTo,
              cssClass: "regex-debug-outer",
              captures,
            });

            for (const cap of captures) {
              results.push({
                from: cap.from,
                to: cap.to,
                cssClass: `regex-debug-group-${cap.groupIndex}`,
                captures: [],
              });
            }
          } else {
            results.push({
              from: fullFrom,
              to: fullTo,
              cssClass: item.cssClasses,
              captures: [],
            });
          }
        }
      } catch {
        // invalid regex, skip
      }
    }

    lineStartOffset += line.length + 1;
  }

  return results;
}
