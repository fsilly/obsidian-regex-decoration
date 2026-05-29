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

      const hasGroupClasses = item.groupClasses.some((c) => c.trim());
      if (!debug && !hasGroupClasses) continue;

      try {
        const regex = new RegExp(item.regex, "gd");
        let match: RegExpExecArray | null;

        regex.lastIndex = 0;
        while ((match = regex.exec(line)) !== null) {
          const indices = (match as RegExpExecArray & { indices: Array<[number, number] | undefined> }).indices;
          const fullFrom = lineStartOffset + match.index;
          const fullTo = lineStartOffset + match.index + match[0].length;

          if (debug) {
            const captures: CaptureGroupInfo[] = [];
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
          }

          if (indices) {
            for (let i = 1; i < indices.length; i++) {
              const group = indices[i];
              const classForGroup = item.groupClasses[i - 1];
              if (group && classForGroup && classForGroup.trim()) {
                results.push({
                  from: lineStartOffset + group[0],
                  to: lineStartOffset + group[1],
                  cssClass: classForGroup.trim(),
                  captures: [],
                });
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

  return results;
}
