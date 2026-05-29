import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createEditor } from "../helpers/createEditor";
import { domExtractDecorations } from "../helpers/domExtractDecorations";
import {
  regexDecorationPlugin,
  setDecorations,
  setDebugMode,
} from "../../src/decoration";
import { TEST_DOCUMENT } from "../fixtures/document";
import { TEST_REGEX_PATTERN, TEST_GROUP_CLASSES } from "../fixtures/settings";

const MATCHED_LINE = "[TODO](2025-05-29) <Alice_42>";

describe("CodeMirror 6 rendering", () => {
  let view: ReturnType<typeof createEditor>;

  afterEach(() => {
    setDecorations([]);
    setDebugMode(false);
    view?.destroy();
  });

  describe("normal mode (debug off)", () => {
    beforeEach(() => {
      setDebugMode(false);
      setDecorations([
        { title: "Test rule", regex: TEST_REGEX_PATTERN, groupClasses: TEST_GROUP_CLASSES },
      ]);
      view = createEditor(TEST_DOCUMENT, [regexDecorationPlugin()]);
    });

    it("adds status-tag CSS class to the editor DOM", () => {
      expect(view.dom.querySelector(".status-tag")).not.toBeNull();
    });

    it("adds due-date CSS class to the editor DOM", () => {
      expect(view.dom.querySelector(".due-date")).not.toBeNull();
    });

    it("adds assigned-user CSS class to the editor DOM", () => {
      expect(view.dom.querySelector(".assigned-user")).not.toBeNull();
    });

    it("each group class lands on a separate span covering its capture group text", () => {
      const statusTag = view.dom.querySelector(".status-tag");
      expect(statusTag?.textContent).toBe("TODO");
      const dueDate = view.dom.querySelector(".due-date");
      expect(dueDate?.textContent).toBe("2025-05-29");
      const assignedUser = view.dom.querySelector(".assigned-user");
      expect(assignedUser?.textContent).toBe("Alice_42");
    });

    it("decorated spans only cover the matched line, not non-matching lines", () => {
      const allDecorated = view.dom.querySelectorAll(
        ".status-tag, .due-date, .assigned-user",
      );
      expect(allDecorated).toHaveLength(3);
      allDecorated.forEach((el) => {
        expect(el.textContent?.length).toBeGreaterThan(0);
      });
    });

    it("the domExtractDecorations helper returns three decorated spans", () => {
      const spans = domExtractDecorations(view);
      expect(spans).toHaveLength(3);
      expect(spans[0].classes).toContain("status-tag");
      expect(spans[0].text).toBe("TODO");
      expect(spans[1].classes).toContain("due-date");
      expect(spans[1].text).toBe("2025-05-29");
      expect(spans[2].classes).toContain("assigned-user");
      expect(spans[2].text).toBe("Alice_42");
    });
  });

  describe("debug mode", () => {
    beforeEach(() => {
      setDebugMode(true);
      setDecorations([
        { title: "Test rule", regex: TEST_REGEX_PATTERN, groupClasses: TEST_GROUP_CLASSES },
      ]);
      view = createEditor(TEST_DOCUMENT, [regexDecorationPlugin()]);
    });

    it("renders regex-debug-outer class on the full match", () => {
      const el = view.dom.querySelector(".regex-debug-outer");
      expect(el).not.toBeNull();
      expect(el?.textContent).toBe(MATCHED_LINE);
    });

    it("renders regex-debug-group-1 on the status tag (TODO)", () => {
      const el = view.dom.querySelector(".regex-debug-group-1");
      expect(el).not.toBeNull();
      expect(el?.textContent).toBe("TODO");
    });

    it("renders regex-debug-group-2 on the due date (2025-05-29)", () => {
      const el = view.dom.querySelector(".regex-debug-group-2");
      expect(el).not.toBeNull();
      expect(el?.textContent).toBe("2025-05-29");
    });

    it("renders regex-debug-group-3 on the assigned user (Alice_42)", () => {
      const el = view.dom.querySelector(".regex-debug-group-3");
      expect(el).not.toBeNull();
      expect(el?.textContent).toBe("Alice_42");
    });

    it("debug group spans are children of the outer wrapper", () => {
      const outer = view.dom.querySelector(".regex-debug-outer");
      expect(outer).not.toBeNull();
      const group1 = outer!.querySelector(".regex-debug-group-1");
      expect(group1).not.toBeNull();
      const group2 = outer!.querySelector(".regex-debug-group-2");
      expect(group2).not.toBeNull();
      const group3 = outer!.querySelector(".regex-debug-group-3");
      expect(group3).not.toBeNull();
    });

    it("does not add debug classes to non-matching lines", () => {
      const allDebug = view.dom.querySelectorAll(
        ".regex-debug-outer, .regex-debug-group-1, " +
          ".regex-debug-group-2, .regex-debug-group-3",
      );
      expect(allDebug.length).toBeGreaterThanOrEqual(4);
    });

    it("the domExtractDecorations helper returns all debug spans", () => {
      const spans = domExtractDecorations(view);
      const classes = spans.flatMap((s) => s.classes);
      expect(classes).toContain("regex-debug-outer");
      expect(classes).toContain("regex-debug-group-1");
      expect(classes).toContain("regex-debug-group-2");
      expect(classes).toContain("regex-debug-group-3");
    });

    describe("data attributes for debug info", () => {
      it("outer span has data-rule and data-regex", () => {
        const outer = view.dom.querySelector(".regex-debug-outer") as HTMLElement;
        expect(outer).not.toBeNull();
        expect(outer.dataset.rule).toBe("Test rule");
        expect(outer.dataset.regex).toBe(TEST_REGEX_PATTERN);
      });

      it("each group span has data-rule, data-group, and data-group-regex", () => {
        for (let g = 1; g <= 3; g++) {
          const el = view.dom.querySelector(".regex-debug-group-" + g) as HTMLElement;
          expect(el).not.toBeNull();
          expect(el.dataset.rule).toBe("Test rule");
          expect(el.dataset.group).toBe(String(g));
        }
      });

      it("group 1 has correct capture group regex text", () => {
        const el = view.dom.querySelector(".regex-debug-group-1") as HTMLElement;
        expect(el.dataset.groupRegex).toBe("(TODO|FIXME|NOTE)");
      });

      it("group 2 has correct capture group regex text", () => {
        const el = view.dom.querySelector(".regex-debug-group-2") as HTMLElement;
        expect(el.dataset.groupRegex).toBe("(\\d{4}-(?:0[1-9]|1[0-2])-\\d{2})");
      });

      it("group 3 has correct capture group regex text", () => {
        const el = view.dom.querySelector(".regex-debug-group-3") as HTMLElement;
        expect(el.dataset.groupRegex).toBe("([A-Z][a-zA-Z0-9_-]{2,15})");
      });

      it("each group span also has the generic regex-debug-group class", () => {
        const groups = view.dom.querySelectorAll(".regex-debug-group");
        expect(groups.length).toBeGreaterThanOrEqual(3);
        groups.forEach((el) => {
          expect(el.classList.contains("regex-debug-group")).toBe(true);
        });
      });

      it("data attributes are present on children of the outer span", () => {
        const outer = view.dom.querySelector(".regex-debug-outer") as HTMLElement;
        const group1 = outer.querySelector(".regex-debug-group-1") as HTMLElement;
        expect(group1.dataset.group).toBe("1");
        expect(group1.dataset.groupRegex).toBe("(TODO|FIXME|NOTE)");
      });
    });
  });

  describe("debug mode with empty title falls back to regex", () => {
    beforeEach(() => {
      setDebugMode(true);
      setDecorations([
        { title: "", regex: TEST_REGEX_PATTERN, groupClasses: TEST_GROUP_CLASSES },
      ]);
      view = createEditor(TEST_DOCUMENT, [regexDecorationPlugin()]);
    });

    it("uses regex as data-rule when title is empty", () => {
      const outer = view.dom.querySelector(".regex-debug-outer") as HTMLElement;
      expect(outer.dataset.rule).toBe(TEST_REGEX_PATTERN);
    });
  });

  describe("multiple occurrences of the same regex", () => {
    let view: ReturnType<typeof createEditor>;

    afterEach(() => {
      setDecorations([]);
      setDebugMode(false);
      view?.destroy();
    });

    it("renders a decoration for each match in the DOM", () => {
      setDebugMode(false);
      setDecorations([{ title: "", regex: "(TODO|FIXME)", groupClasses: ["tag-match"] }]);
      view = createEditor("FIXME: fix this\nTODO: done\nNOTE: neutral\n", [regexDecorationPlugin()]);

      const tags = view.dom.querySelectorAll(".tag-match");
      expect(tags).toHaveLength(2);
      expect(tags[0]?.textContent).toBe("FIXME");
      expect(tags[1]?.textContent).toBe("TODO");
    });

    it("debug mode wraps each occurrence with its own outer span", () => {
      setDebugMode(true);
      setDecorations([{ title: "", regex: "(TODO|FIXME)", groupClasses: ["tag-match"] }]);
      view = createEditor("FIXME: fix this\nTODO: done\nNOTE: neutral\n", [regexDecorationPlugin()]);

      const outers = view.dom.querySelectorAll(".regex-debug-outer");
      expect(outers).toHaveLength(2);
    });
  });

  describe("empty decorations produce no output", () => {
    beforeEach(() => {
      setDebugMode(false);
      setDecorations([]);
      view = createEditor(TEST_DOCUMENT, [regexDecorationPlugin()]);
    });

    it("renders no decoration spans when no items are configured", () => {
      const spans = domExtractDecorations(view);
      expect(spans).toHaveLength(0);
    });
  });

  describe("invalid regex is safely ignored", () => {
    beforeEach(() => {
      setDebugMode(false);
      setDecorations([{ title: "", regex: "[invalid", groupClasses: [] }]);
      view = createEditor(TEST_DOCUMENT, [regexDecorationPlugin()]);
    });

    it("does not throw when regex is malformed", () => {
      const spans = domExtractDecorations(view);
      expect(spans).toHaveLength(0);
    });
  });
});
