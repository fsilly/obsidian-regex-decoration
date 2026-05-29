import { createPlugin } from "../helpers/createPlugin";
import { createDocument } from "../helpers/createDocument";
import { TEST_DOCUMENT } from "../fixtures/document";
import { TEST_REGEX_PATTERN } from "../fixtures/settings";

const DOCUMENT = createDocument(TEST_DOCUMENT);
const LINE = DOCUMENT.getLine(0);
const TODO_START = LINE.indexOf("TODO");
const DATE_START = LINE.indexOf("2025-05-29");
const USER_START = LINE.indexOf("Alice_42");

describe("settings-driven decoration output", () => {
  describe("decoration generation (debug mode off)", () => {
    const plugin = createPlugin({
      debugMode: false,
      decorations: [{
        title: "",
        regex: TEST_REGEX_PATTERN,
        groupClasses: ["status-tag", "due-date", "assigned-user"],
      }],
    });

    const decorations = plugin.decorate(DOCUMENT.text);

    it("produces one decoration per capture group", () => {
      expect(decorations).toHaveLength(3);
    });

    it("group 1 gets its own CSS class", () => {
      const g1 = decorations.find((d) => d.from === TODO_START);
      expect(g1).toBeDefined();
      expect(g1!.cssClass).toBe("status-tag");
    });

    it("group 2 gets its own CSS class", () => {
      const g2 = decorations.find((d) => d.from === DATE_START);
      expect(g2).toBeDefined();
      expect(g2!.cssClass).toBe("due-date");
    });

    it("group 3 gets its own CSS class", () => {
      const g3 = decorations.find((d) => d.from === USER_START);
      expect(g3).toBeDefined();
      expect(g3!.cssClass).toBe("assigned-user");
    });

    it("each decoration spans exactly its capture group range", () => {
      const g1 = decorations.find((d) => d.from === TODO_START)!;
      expect(g1.from).toBe(TODO_START);
      expect(g1.to).toBe(TODO_START + 4);

      const g2 = decorations.find((d) => d.from === DATE_START)!;
      expect(g2.from).toBe(DATE_START);
      expect(g2.to).toBe(DATE_START + 10);

      const g3 = decorations.find((d) => d.from === USER_START)!;
      expect(g3.from).toBe(USER_START);
      expect(g3.to).toBe(USER_START + 8);
    });

    it("produces no decorations for false-positive lines", () => {
      for (let i = 1; i < DOCUMENT.lineCount; i++) {
        const decsOnLine = decorations.filter((d) => {
          const lineStart = DOCUMENT.lines.slice(0, i).join("\n").length + 1;
          const lineEnd = lineStart + DOCUMENT.getLine(i).length;
          return d.from >= lineStart && d.to <= lineEnd;
        });
        expect(decsOnLine).toHaveLength(0);
      }
    });
  });

  describe("multiple CSS classes on a single group", () => {
    const plugin = createPlugin({
      debugMode: false,
      decorations: [{
        title: "",
        regex: TEST_REGEX_PATTERN,
        groupClasses: ["status-tag highlight", "due-date", "assigned-user"],
      }],
    });

    const decorations = plugin.decorate(DOCUMENT.text);

    it("group 1 can have multiple CSS classes", () => {
      const g1 = decorations.find((d) => d.from === TODO_START);
      expect(g1).toBeDefined();
      const classes = g1!.cssClass.split(/\s+/);
      expect(classes).toContain("status-tag");
      expect(classes).toContain("highlight");
    });

    it("multiple classes on group 1 does not affect other groups", () => {
      expect(decorations).toHaveLength(3);
      const g2 = decorations.find((d) => d.from === DATE_START);
      expect(g2!.cssClass).toBe("due-date");
      const g3 = decorations.find((d) => d.from === USER_START);
      expect(g3!.cssClass).toBe("assigned-user");
    });
  });

  describe("debug mode decorations", () => {
    const plugin = createPlugin({
      debugMode: true,
      decorations: [{
        title: "",
        regex: TEST_REGEX_PATTERN,
        groupClasses: ["status-tag", "due-date", "assigned-user"],
      }],
    });

    const decorations = plugin.decorate(DOCUMENT.text);

    it("injects debug wrapper on the matched line", () => {
      const debugOuter = decorations.filter((d) => d.cssClass === "regex-debug-outer");
      expect(debugOuter).toHaveLength(1);
    });

    it("injects debug group classes for all three capture groups", () => {
      expect(decorations.filter((d) => d.cssClass === "regex-debug-group-1")).toHaveLength(1);
      expect(decorations.filter((d) => d.cssClass === "regex-debug-group-2")).toHaveLength(1);
      expect(decorations.filter((d) => d.cssClass === "regex-debug-group-3")).toHaveLength(1);
    });

    it("capture group decorations have correct text ranges", () => {
      const g1 = decorations.find((d) => d.cssClass === "regex-debug-group-1")!;
      const g2 = decorations.find((d) => d.cssClass === "regex-debug-group-2")!;
      const g3 = decorations.find((d) => d.cssClass === "regex-debug-group-3")!;

      expect(g1.from).toBe(TODO_START);
      expect(g1.to).toBe(TODO_START + 4);
      expect(g2.from).toBe(DATE_START);
      expect(g2.to).toBe(DATE_START + 10);
      expect(g3.from).toBe(USER_START);
      expect(g3.to).toBe(USER_START + 8);
    });

    it("debug output does not affect non-matching lines", () => {
      const nonMatching = decorations.filter((d) => d.from > DOCUMENT.getLine(0).length);
      expect(nonMatching).toHaveLength(0);
    });
  });

  describe("settings control decoration output", () => {
    it("changing groupClasses changes decoration results", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: TEST_REGEX_PATTERN,
          groupClasses: ["custom-class", "", ""],
        }],
      });

      const decorations = plugin.decorate(DOCUMENT.text);
      expect(decorations).toHaveLength(1);
      expect(decorations[0].cssClass).toBe("custom-class");
    });

    it("toggling debug mode changes decoration output", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: TEST_REGEX_PATTERN,
          groupClasses: ["status-tag", "due-date", "assigned-user"],
        }],
      });

      expect(plugin.decorate(DOCUMENT.text).every((d) => d.cssClass !== "regex-debug-outer")).toBe(true);

      plugin.setDebugMode(true);
      expect(plugin.decorate(DOCUMENT.text).some((d) => d.cssClass === "regex-debug-outer")).toBe(true);
    });
  });

  describe("deterministic output", () => {
    it("same input produces identical decoration results", () => {
      const plugin = createPlugin({
        debugMode: true,
        decorations: [{
          title: "",
          regex: TEST_REGEX_PATTERN,
          groupClasses: ["status-tag", "due-date", "assigned-user"],
        }],
      });

      expect(plugin.decorate(DOCUMENT.text)).toEqual(plugin.decorate(DOCUMENT.text));
    });
  });
});
