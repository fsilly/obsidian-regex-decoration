export function extractCaptureGroups(regexStr: string): string[] {
  try {
    new RegExp(regexStr);
  } catch {
    return [];
  }
  interface GroupFrame { start: number; isCapture: boolean }
  const groups: Array<{ start: number; text: string }> = [];
  const stack: GroupFrame[] = [];
  let i = 0;
  while (i < regexStr.length) {
    const ch = regexStr[i];
    if (ch === "\\") { i += 2; continue; }
    if (ch === "[") {
      i++;
      while (i < regexStr.length) {
        if (regexStr[i] === "\\") i++;
        else if (regexStr[i] === "]") break;
        i++;
      }
      i++;
      continue;
    }
    if (ch === "(") {
      const start = i;
      i++;
      let isCapture = true;
      if (i < regexStr.length && regexStr[i] === "?") {
        i++;
        if (i < regexStr.length) {
          const c = regexStr[i];
          if (c === ":") isCapture = false;
          else if (c === "=" || c === "!") isCapture = false;
          else if (c === "<") {
            i++;
            if (i < regexStr.length && (regexStr[i] === "=" || regexStr[i] === "!")) {
              isCapture = false;
            } else {
              while (i < regexStr.length && regexStr[i] !== ">") {
                if (regexStr[i] === "\\") i++;
                i++;
              }
            }
          }
          else if (c === ">" || c === "|") isCapture = false;
        }
      }
      stack.push({ start, isCapture });
      continue;
    }
    if (ch === ")") {
      const frame = stack.pop();
      if (frame && frame.isCapture) {
        groups.push({ start: frame.start, text: regexStr.slice(frame.start, i + 1) });
      }
      i++;
      continue;
    }
    i++;
  }
  return groups.sort((a, b) => a.start - b.start).map((g) => g.text);
}

export function countCaptureGroups(regexStr: string): number {
  return extractCaptureGroups(regexStr).length;
}
