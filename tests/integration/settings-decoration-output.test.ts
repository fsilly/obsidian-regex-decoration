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

  describe("multi-line block regex matching (full-text)", () => {
    const BLOCK_REGEX = "\\n{2,}((\\s*[^\\n-].*?[^:\\s])\\s*:\\n((?:-\\s+.+(?:\\n|$))+))\\n{2,}";
    const BLOCK_TEXT = [
      "some intro",
      "",
      "Important Header:",
      "- item one",
      "- item two",
      "- item three",
      "",
      "",
      "more content after",
    ].join("\n");

    it("matches a multi-line block through the full pipeline", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: BLOCK_REGEX,
          groupClasses: ["block-match", "header-match", "bullet-list"],
        }],
      });

      const decorations = plugin.decorate(BLOCK_TEXT);

      // Full block (group 1): "Important Header:\n- item one\n- item two\n- item three\n"
      const block = decorations.find((d) => d.cssClass === "block-match")!;
      expect(block).toBeDefined();
      expect(BLOCK_TEXT.slice(block.from, block.to)).toBe("Important Header:\n- item one\n- item two\n- item three\n");

      // Header (group 2): "Important Header"
      const header = decorations.find((d) => d.cssClass === "header-match");
      expect(header).toBeDefined();
      expect(BLOCK_TEXT.slice(header!.from, header!.to)).toBe("Important Header");

      // Bullet list (group 3): "- item one\n- item two\n- item three\n"
      const list = decorations.find((d) => d.cssClass === "bullet-list");
      expect(list).toBeDefined();
      expect(BLOCK_TEXT.slice(list!.from, list!.to)).toBe("- item one\n- item two\n- item three\n");
    });

    it("does not match when there is no blank-line gap before the block", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: BLOCK_REGEX,
          groupClasses: ["block-match"],
        }],
      });

      const decorations = plugin.decorate("no gap\nHeader:\n- item\n");
      expect(decorations.filter((d) => d.cssClass === "block-match")).toHaveLength(0);
    });

    it("does not match when there is no blank-line gap after the block", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: BLOCK_REGEX,
          groupClasses: ["block-match"],
        }],
      });

      const decorations = plugin.decorate("\n\nHeader:\n- item\nno gap");
      expect(decorations.filter((d) => d.cssClass === "block-match")).toHaveLength(0);
    });

    it("matches multiple blocks in the same document", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: BLOCK_REGEX,
          groupClasses: ["block-match"],
        }],
      });

      const TEXT = [
        "intro",
        "",
        "Block A:",
        "- a1",
        "",
        "",
        "middle",
        "",
        "Block B:",
        "- b1",
        "- b2",
        "",
        "",
        "end",
      ].join("\n");

      const decorations = plugin.decorate(TEXT);
      expect(decorations.filter((d) => d.cssClass === "block-match")).toHaveLength(2);
    });

    it("debug outer covers all group spans — ranges nest properly", () => {
      const plugin = createPlugin({
        debugMode: true,
        decorations: [{
          title: "",
          regex: BLOCK_REGEX,
          groupClasses: ["block-match", "header-match", "bullet-list"],
        }],
      });

      const decorations = plugin.decorate(BLOCK_TEXT);

      const outer = decorations.find((d) => d.cssClass === "regex-debug-outer")!;
      expect(outer).toBeDefined();
      expect(BLOCK_TEXT.slice(outer.from, outer.to)).toBe("\n\nImportant Header:\n- item one\n- item two\n- item three\n\n\n");

      const groups = decorations.filter((d) => d.cssClass.startsWith("regex-debug-group-"));
      expect(groups).toHaveLength(3);

      for (const g of groups) {
        expect(g.from).toBeGreaterThanOrEqual(outer.from);
        expect(g.to).toBeLessThanOrEqual(outer.to);
      }

      const g1 = decorations.find((d) => d.cssClass === "regex-debug-group-1")!;
      expect(BLOCK_TEXT.slice(g1.from, g1.to)).toBe("Important Header:\n- item one\n- item two\n- item three\n");

      const g2 = decorations.find((d) => d.cssClass === "regex-debug-group-2")!;
      expect(BLOCK_TEXT.slice(g2.from, g2.to)).toBe("Important Header");

      const g3 = decorations.find((d) => d.cssClass === "regex-debug-group-3")!;
      expect(BLOCK_TEXT.slice(g3.from, g3.to)).toBe("- item one\n- item two\n- item three\n");
    });
  });

  describe("multiple occurrences of the same regex", () => {
    const TEXT = "FIXME: fix this\nTODO: done\nNOTE: neutral\n";

    it("produces one decoration per occurrence", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: "(TODO|FIXME)",
          groupClasses: ["tag-match"],
        }],
      });

      const decorations = plugin.decorate(TEXT);
      expect(decorations.filter((d) => d.cssClass === "tag-match")).toHaveLength(2);
    });

    it("each occurrence has the correct capture text", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: "(TODO|FIXME)",
          groupClasses: ["tag-match"],
        }],
      });

      const decorations = plugin.decorate(TEXT);
      const fixme = decorations.find((d) => d.from === TEXT.indexOf("FIXME"));
      expect(fixme).toBeDefined();
      expect(TEXT.slice(fixme!.from, fixme!.to)).toBe("FIXME");

      const todo = decorations.find((d) => d.from === TEXT.indexOf("TODO"));
      expect(todo).toBeDefined();
      expect(TEXT.slice(todo!.from, todo!.to)).toBe("TODO");
    });

    it("debug mode wraps every occurrence individually", () => {
      const plugin = createPlugin({
        debugMode: true,
        decorations: [{
          title: "",
          regex: "(TODO|FIXME)",
          groupClasses: ["tag-match"],
        }],
      });

      const decorations = plugin.decorate(TEXT);
      const outerSpans = decorations.filter((d) => d.cssClass === "regex-debug-outer");
      expect(outerSpans).toHaveLength(2);
    });
  });

  describe("overlapping rules — one regex covers another's regex", () => {
    const TEXT = "Status: TODO";
    const MATCH_START = TEXT.indexOf("TODO");

    it("two rules matching the same text produce independent decorations", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [
          { title: "Broad rule", regex: "(TODO|FIXME)", groupClasses: ["broad-tag"] },
          { title: "Narrow rule", regex: "(TODO)", groupClasses: ["narrow-tag"] },
        ],
      });

      const decorations = plugin.decorate(TEXT);
      expect(decorations).toHaveLength(2);

      const broad = decorations.find((d) => d.cssClass === "broad-tag");
      expect(broad).toBeDefined();
      expect(broad!.from).toBe(MATCH_START);
      expect(broad!.to).toBe(MATCH_START + 4);

      const narrow = decorations.find((d) => d.cssClass === "narrow-tag");
      expect(narrow).toBeDefined();
      expect(narrow!.from).toBe(MATCH_START);
      expect(narrow!.to).toBe(MATCH_START + 4);
    });

    it("overlapping rules with multi-class groupClasses both apply correctly", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [
          { title: "Broad rule", regex: "(TODO|FIXME)", groupClasses: ["broad-tag highlight"] },
          { title: "Narrow rule", regex: "(TODO)", groupClasses: ["narrow-tag urgent"] },
        ],
      });

      const decorations = plugin.decorate(TEXT);
      expect(decorations).toHaveLength(2);

      const broad = decorations.find((d) => d.from === MATCH_START && d.cssClass.includes("broad-tag"));
      expect(broad).toBeDefined();
      const broadClasses = broad!.cssClass.split(/\s+/);
      expect(broadClasses).toContain("broad-tag");
      expect(broadClasses).toContain("highlight");

      const narrow = decorations.find((d) => d.from === MATCH_START && d.cssClass.includes("narrow-tag"));
      expect(narrow).toBeDefined();
      const narrowClasses = narrow!.cssClass.split(/\s+/);
      expect(narrowClasses).toContain("narrow-tag");
      expect(narrowClasses).toContain("urgent");
    });

    it("overlapping rules do not merge or interfere with each other's class lists", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [
          { title: "Alpha", regex: "(TODO|FIXME)", groupClasses: ["alpha"] },
          { title: "Bravo", regex: "(TODO)", groupClasses: ["bravo"] },
        ],
      });

      const decorations = plugin.decorate(TEXT);
      const alphaDec = decorations.find((d) => d.cssClass === "alpha");
      const bravoDec = decorations.find((d) => d.cssClass === "bravo");

      expect(alphaDec).toBeDefined();
      expect(bravoDec).toBeDefined();

      expect(alphaDec!.cssClass).toBe("alpha");
      expect(bravoDec!.cssClass).toBe("bravo");
      expect(alphaDec!.cssClass).not.toContain("bravo");
      expect(bravoDec!.cssClass).not.toContain("alpha");
    });
  });

  describe("per-line anchored regex ^(.*\\S:.*)$ in pipeline", () => {
    const COLON_REGEX = "^(.*\\S:.*)$";
    const TEXT = "alpha: one\njust a line\nbeta: two\n";

    it("matches lines ending with colon-content", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: COLON_REGEX,
          groupClasses: ["colon-line"],
        }],
      });

      const decorations = plugin.decorate(TEXT);
      expect(decorations.filter((d) => d.cssClass === "colon-line")).toHaveLength(2);
    });

    it("each colon match covers the full line text", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: COLON_REGEX,
          groupClasses: ["colon-line"],
        }],
      });

      const decorations = plugin.decorate(TEXT);
      const alpha = decorations.find((d) => TEXT.slice(d.from, d.to) === "alpha: one")!;
      expect(alpha).toBeDefined();
      const beta = decorations.find((d) => TEXT.slice(d.from, d.to) === "beta: two")!;
      expect(beta).toBeDefined();
    });

    it("debug mode produces one outer + one group per match", () => {
      const plugin = createPlugin({
        debugMode: true,
        decorations: [{
          title: "",
          regex: COLON_REGEX,
          groupClasses: ["colon-line"],
        }],
      });

      const decorations = plugin.decorate(TEXT);
      expect(decorations.filter((d) => d.cssClass === "regex-debug-outer")).toHaveLength(2);
      expect(decorations.filter((d) => d.cssClass === "regex-debug-group-1")).toHaveLength(2);
    });

    it("does not match lines without a colon", () => {
      const plugin = createPlugin({
        debugMode: false,
        decorations: [{
          title: "",
          regex: COLON_REGEX,
          groupClasses: ["colon-line"],
        }],
      });

      const decorations = plugin.decorate("just a line\nno colon here\n");
      expect(decorations.filter((d) => d.cssClass === "colon-line")).toHaveLength(0);
    });
  });
});
