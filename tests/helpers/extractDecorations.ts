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

interface MatchIndices {
  indices: Array<[number, number] | undefined>;
}

function extractMatch(
  results: DecorationInfo[],
  match: RegExpExecArray,
  text: string,
  item: DecorationItem,
  offset: number,
  debug: boolean,
): void {
  const indices = (match as unknown as MatchIndices).indices;
  const fullMatch = indices[0];
  if (!fullMatch) return;
  const fullFrom = offset + fullMatch[0];
  const fullTo = offset + fullMatch[1];

  if (debug) {
    const captures: CaptureGroupInfo[] = [];
    if (indices) {
      for (let i = 1; i < indices.length; i++) {
        const group = indices[i];
        if (group) {
          captures.push({
            groupIndex: i,
            text: text.slice(offset + group[0], offset + group[1]),
            from: offset + group[0],
            to: offset + group[1],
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
          from: offset + group[0],
          to: offset + group[1],
          cssClass: classForGroup.trim(),
          captures: [],
        });
      }
    }
  }
}

export function extractDecorations(
  text: string,
  items: DecorationItem[],
  debug: boolean,
): DecorationInfo[] {
  const results: DecorationInfo[] = [];

  for (const item of items) {
    if (!item.regex) continue;

    const hasGroupClasses = item.groupClasses.some((c) => c.trim());
    if (!debug && !hasGroupClasses) continue;

    try {
      const isMultiLine = item.regex.includes("\\n");

      if (isMultiLine) {
        const regex = new RegExp(item.regex, "gdm");
        regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          extractMatch(results, match, text, item, 0, debug);
        }
      } else {
        const lines = text.split("\n");
        let lineStartOffset = 0;
        for (const line of lines) {
          const regex = new RegExp(item.regex, "gd");
          regex.lastIndex = 0;
          let match: RegExpExecArray | null;
          while ((match = regex.exec(line)) !== null) {
            extractMatch(results, match, line, item, lineStartOffset, debug);
          }
          lineStartOffset += line.length + 1;
        }
      }
    } catch {
      // invalid regex, skip
    }
  }

  return results;
}
