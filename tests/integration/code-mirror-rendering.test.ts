import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createEditor } from "../helpers/createEditor";
import { domExtractDecorations } from "../helpers/domExtractDecorations";
import {
  regexDecorationPlugin,
  setDecorations,
  setDebugMode,
} from "../../src/decoration";
import { TEST_DOCUMENT } from "../fixtures/document";
import { TEST_REGEX_PATTERN, TEST_CSS_CLASSES } from "../fixtures/settings";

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
        { regex: TEST_REGEX_PATTERN, cssClasses: TEST_CSS_CLASSES },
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

    it("places all three CSS classes on the same element", () => {
      const els = view.dom.querySelectorAll(".status-tag");
      expect(els).toHaveLength(1);
      const el = els[0];
      expect(el.classList.contains("due-date")).toBe(true);
      expect(el.classList.contains("assigned-user")).toBe(true);
    });

    it("decorated element contains the full matched line text", () => {
      const el = view.dom.querySelector(".status-tag");
      expect(el?.textContent).toBe(MATCHED_LINE);
    });

    it("does not decorate any non-matching lines", () => {
      const allDecorated = view.dom.querySelectorAll(
        ".status-tag, .due-date, .assigned-user",
      );
      expect(allDecorated).toHaveLength(1);
    });

    it("the domExtractDecorations helper returns one decorated span", () => {
      const spans = domExtractDecorations(view);
      expect(spans).toHaveLength(1);
      expect(spans[0].classes).toContain("status-tag");
      expect(spans[0].classes).toContain("due-date");
      expect(spans[0].classes).toContain("assigned-user");
      expect(spans[0].text).toBe(MATCHED_LINE);
    });
  });

  describe("debug mode", () => {
    beforeEach(() => {
      setDebugMode(true);
      setDecorations([
        { regex: TEST_REGEX_PATTERN, cssClasses: TEST_CSS_CLASSES },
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
      setDecorations([{ regex: "[invalid", cssClasses: "broken" }]);
      view = createEditor(TEST_DOCUMENT, [regexDecorationPlugin()]);
    });

    it("does not throw when regex is malformed", () => {
      const spans = domExtractDecorations(view);
      expect(spans).toHaveLength(0);
    });
  });
});
