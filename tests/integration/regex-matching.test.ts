import { createDocument } from "../helpers/createDocument";
import { TEST_DOCUMENT } from "../fixtures/document";
import { TEST_REGEX_PATTERN } from "../fixtures/settings";

const DOCUMENT = createDocument(TEST_DOCUMENT);

describe("regex engine", () => {
  describe("regex compilation", () => {
    it("compiles the test regex without errors", () => {
      expect(() => new RegExp(TEST_REGEX_PATTERN, "gd")).not.toThrow();
    });
  });

  describe("single correct match", () => {
    const regex = new RegExp(TEST_REGEX_PATTERN, "gd");

    it("matches exactly one line in the document", () => {
      const matchingLines = DOCUMENT.lines.filter((line) => {
        regex.lastIndex = 0;
        return regex.test(line);
      });
      expect(matchingLines).toHaveLength(1);
    });

    it("the first line is the match", () => {
      regex.lastIndex = 0;
      expect(regex.test(DOCUMENT.getLine(0))).toBe(true);
    });
  });

  describe("capture groups", () => {
    const regex = new RegExp(TEST_REGEX_PATTERN, "gd");

    it("captures TODO as group 1", () => {
      regex.lastIndex = 0;
      const match = regex.exec(DOCUMENT.getLine(0));
      expect(match).not.toBeNull();
      expect(match![1]).toBe("TODO");
    });

    it("captures 2025-05-29 as group 2", () => {
      regex.lastIndex = 0;
      const match = regex.exec(DOCUMENT.getLine(0));
      expect(match).not.toBeNull();
      expect(match![2]).toBe("2025-05-29");
    });

    it("captures Alice_42 as group 3", () => {
      regex.lastIndex = 0;
      const match = regex.exec(DOCUMENT.getLine(0));
      expect(match).not.toBeNull();
      expect(match![3]).toBe("Alice_42");
    });
  });

  describe("false-positive rejection", () => {
    const regex = new RegExp(TEST_REGEX_PATTERN, "gd");

    it.each([
      [1, "malformed date (YY-MM-DD)"],
      [2, "wrong date separator (/)"],
      [3, "extra space before parenthesis"],
      [4, "missing space before angle bracket"],
      [5, "lowercase username start"],
      [6, "username too short (< 3 chars)"],
      [7, "zero instead of O in TODO"],
      [8, "space in username"],
      [9, "missing angle brackets"],
      [10, "missing square brackets"],
      [11, "invalid month (13)"],
    ])("rejects line %d: %s", (lineIndex) => {
      regex.lastIndex = 0;
      expect(regex.test(DOCUMENT.getLine(lineIndex))).toBe(false);
    });
  });

  describe("strict boundary matching", () => {
    const regex = new RegExp(TEST_REGEX_PATTERN, "gd");

    it("does not match a substring within a longer line", () => {
      regex.lastIndex = 0;
      const line = "prefix [TODO](2025-05-29) <Alice_42> suffix";
      expect(regex.test(line)).toBe(false);
    });

    it("does not match an incomplete line", () => {
      regex.lastIndex = 0;
      expect(regex.test("[TODO](2025-05-29) <Alice_4")).toBe(false);
    });
  });
});
