import { createPlugin } from "../helpers/createPlugin";
import { createDocument } from "../helpers/createDocument";
import { TEST_DOCUMENT } from "../fixtures/document";
import { TEST_REGEX_PATTERN, TEST_CSS_CLASSES } from "../fixtures/settings";

const DOCUMENT = createDocument(TEST_DOCUMENT);

describe("settings-driven decoration output", () => {
  describe("decoration generation (debug mode off)", () => {
    const plugin = createPlugin({
      debugMode: false,
      decorations: [{ regex: TEST_REGEX_PATTERN, cssClasses: TEST_CSS_CLASSES }],
    });

    const decorations = plugin.decorate(DOCUMENT.text);

    it("produces decorations only for the matched line", () => {
      expect(decorations).toHaveLength(1);
    });

    it("the decoration spans the full matched line", () => {
      const line = DOCUMENT.getLine(0);
      const lineStart = 0;
      const lineEnd = lineStart + line.length;

      expect(decorations[0].from).toBe(lineStart);
      expect(decorations[0].to).toBe(lineEnd);
    });

    it("applies all three semantic CSS classes", () => {
      const classes = decorations[0].cssClass.split(/\s+/);
      expect(classes).toContain("status-tag");
      expect(classes).toContain("due-date");
      expect(classes).toContain("assigned-user");
    });

    it("produces no decorations for false-positive lines", () => {
      for (let i = 1; i < DOCUMENT.lineCount; i++) {
        const lineStart = DOCUMENT.lines.slice(0, i).join("\n").length + (i > 0 ? 1 : 0);
        const line = DOCUMENT.getLine(i);
        const lineDecorations = decorations.filter(
          (d) => d.from >= lineStart && d.to <= lineStart + line.length
        );
        expect(lineDecorations).toHaveLength(0);
      }
    });
  });

  describe("debug mode decorations", () => {
    const plugin = createPlugin({
      debugMode: true,
      decorations: [{ regex: TEST_REGEX_PATTERN, cssClasses: TEST_CSS_CLASSES }],
    });

    const decorations = plugin.decorate(DOCUMENT.text);

    it("injects debug wrapper on the matched line", () => {
      const debugOuter = decorations.filter((d) => d.cssClass === "regex-debug-outer");
      expect(debugOuter).toHaveLength(1);
    });

    it("injects debug group classes for all three capture groups", () => {
      const group1 = decorations.filter((d) => d.cssClass === "regex-debug-group-1");
      const group2 = decorations.filter((d) => d.cssClass === "regex-debug-group-2");
      const group3 = decorations.filter((d) => d.cssClass === "regex-debug-group-3");

      expect(group1).toHaveLength(1);
      expect(group2).toHaveLength(1);
      expect(group3).toHaveLength(1);
    });

    it("capture group decorations have correct text ranges", () => {
      const line0 = DOCUMENT.getLine(0);
      const todoStart = line0.indexOf("TODO");
      const dateStart = line0.indexOf("2025-05-29");
      const userStart = line0.indexOf("Alice_42");

      const group1 = decorations.find((d) => d.cssClass === "regex-debug-group-1")!;
      const group2 = decorations.find((d) => d.cssClass === "regex-debug-group-2")!;
      const group3 = decorations.find((d) => d.cssClass === "regex-debug-group-3")!;

      expect(group1.from).toBe(todoStart);
      expect(group1.to).toBe(todoStart + 4);
      expect(group2.from).toBe(dateStart);
      expect(group2.to).toBe(dateStart + 10);
      expect(group3.from).toBe(userStart);
      expect(group3.to).toBe(userStart + 8);
    });

    it("debug output does not affect non-matching lines", () => {
      const nonMatchingDecorations = decorations.filter(
        (d) => d.from > DOCUMENT.getLine(0).length
      );
      expect(nonMatchingDecorations).toHaveLength(0);
    });
  });

  describe("settings control decoration output", () => {
    it("changing registration changes decoration results", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{ regex: TEST_REGEX_PATTERN, cssClasses: "custom-class" }],
      });

      const decorations = plugin.decorate(DOCUMENT.text);
      expect(decorations).toHaveLength(1);
      expect(decorations[0].cssClass).toBe("custom-class");
    });

    it("toggling debug mode changes decoration output", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{ regex: TEST_REGEX_PATTERN, cssClasses: TEST_CSS_CLASSES }],
      });

      const normalDecs = plugin.decorate(DOCUMENT.text);
      expect(normalDecs.every((d) => d.cssClass === TEST_CSS_CLASSES)).toBe(true);

      plugin.setDebugMode(true);
      const debugDecs = plugin.decorate(DOCUMENT.text);
      const hasDebugClasses = debugDecs.some(
        (d) =>
          d.cssClass === "regex-debug-outer" ||
          d.cssClass.startsWith("regex-debug-group-")
      );
      expect(hasDebugClasses).toBe(true);
    });
  });

  describe("deterministic output", () => {
    it("same input produces identical decoration results", () => {
      const plugin = createPlugin({
        debugMode: true,
        decorations: [{ regex: TEST_REGEX_PATTERN, cssClasses: TEST_CSS_CLASSES }],
      });

      const result1 = plugin.decorate(DOCUMENT.text);
      const result2 = plugin.decorate(DOCUMENT.text);

      expect(result1).toEqual(result2);
    });
  });
});
