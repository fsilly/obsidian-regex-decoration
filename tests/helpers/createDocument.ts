export interface TestDocument {
  text: string;
  lines: string[];
  lineCount: number;
  getLine(index: number): string;
}

export function createDocument(text: string): TestDocument {
  const lines = text.split("\n");
  return {
    text,
    lines,
    get lineCount() {
      return this.lines.length;
    },
    getLine(index: number): string {
      const line = this.lines[index];
      if (line === undefined) throw new Error(`Line index ${index} out of bounds (document has ${this.lines.length} lines)`);
      return line;
    },
  };
}
