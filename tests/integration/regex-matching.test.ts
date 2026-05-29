import { createDocument } from "../helpers/createDocument";
import { TEST_DOCUMENT } from "../fixtures/document";
import { TEST_REGEX_PATTERN } from "../fixtures/settings";
import { extractCaptureGroups } from "../helpers/extractCaptureGroups";

const DOCUMENT = createDocument(TEST_DOCUMENT);

// Multi-line block regex source: matches a title line ending with ":"
// followed by one or more bullet lines ("- " prefixed), delimited by
// 2+ blank lines on each side.
// Capture groups:
//   1 — the full block (title: + newline + bullets)
//   2 — the title text (without trailing colon/whitespace)
//   3 — the bullet list (dash lines only)
const BLOCK_REGEX = "\\n{2,}((\\s*[^\\n-].*?[^:\\s])\\s*:\\n((?:-\\s+.+(?:\\n|$))+))\\n{2,}";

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

  describe("per-line anchored regexes (^...$)", () => {
    const LINE_REGEX = "^(.*\\S:.*)$";

    it("matches a line containing a colon with non-whitespace before it", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      regex.lastIndex = 0;
      const match = regex.exec("some text: more text");
      expect(match).not.toBeNull();
      expect(match![1]).toBe("some text: more text");
    });

    it("rejects a line without a colon", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      regex.lastIndex = 0;
      expect(regex.test("just a line")).toBe(false);
    });

    it("rejects a line where colon is preceded by whitespace (backtrack fails)", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      regex.lastIndex = 0;
      expect(regex.test("some text : value")).toBe(false);
    });

    it("matches a line where the colon is the last non-space character", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      regex.lastIndex = 0;
      const match = regex.exec("prefix:with:trailing:");
      expect(match).not.toBeNull();
      expect(match![1]).toBe("prefix:with:trailing:");
    });

    it("matches multiple lines across a multi-line document", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      const lines = "alpha: one\nnope\nbeta: two\n".split("\n");
      const results: string[] = [];
      for (const line of lines) {
        regex.lastIndex = 0;
        const m = regex.exec(line);
        if (m) results.push(m[1]);
      }
      expect(results).toEqual(["alpha: one", "beta: two"]);
    });

    it("does not match an empty line", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      regex.lastIndex = 0;
      expect(regex.test("")).toBe(false);
    });

    it("matches a line with colon and trailing whitespace (dot matches space)", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      regex.lastIndex = 0;
      const match = regex.exec("tag: value  ");
      expect(match).not.toBeNull();
      expect(match![1]).toBe("tag: value  ");
    });

    it("matches a line with only a single character before colon", () => {
      const regex = new RegExp(LINE_REGEX, "gd");
      regex.lastIndex = 0;
      const match = regex.exec("x: y");
      expect(match).not.toBeNull();
      expect(match![1]).toBe("x: y");
    });
  });

  describe("per-line start anchor only (^...)", () => {
    it("matches lines starting with TODO", () => {
      const regex = new RegExp("^TODO", "gd");
      regex.lastIndex = 0;
      const match = regex.exec("TODO: something");
      expect(match).not.toBeNull();
      expect(match[0]).toBe("TODO");
    });

    it("does not match TODO mid-line", () => {
      const regex = new RegExp("^TODO", "gd");
      regex.lastIndex = 0;
      expect(regex.test("do TODO today")).toBe(false);
    });
  });

  describe("per-line end anchor only (...$)", () => {
    it("matches lines ending with 'end'", () => {
      const regex = new RegExp("end$", "gd");
      regex.lastIndex = 0;
      const match = regex.exec("the end");
      expect(match).not.toBeNull();
      expect(match[0]).toBe("end");
    });

    it("does not match 'end' mid-line", () => {
      const regex = new RegExp("end$", "gd");
      regex.lastIndex = 0;
      expect(regex.test("end of the line")).toBe(false);
    });
  });

  describe("extractCaptureGroups", () => {
    it("returns groups in opening order for flat capture groups", () => {
      expect(extractCaptureGroups("(a)(b)(c)")).toEqual(["(a)", "(b)", "(c)"]);
    });

    it("returns all capture groups including nested ones", () => {
      expect(extractCaptureGroups("((a)(b))")).toEqual(["((a)(b))", "(a)", "(b)"]);
    });

    it("skips non-capturing groups (?:...)", () => {
      expect(extractCaptureGroups("(a)(?:b)(c)")).toEqual(["(a)", "(c)"]);
    });

    it("skips lookahead groups (?=...) and (?!...)", () => {
      expect(extractCaptureGroups("(a)(?=b)(c)(?!d)")).toEqual(["(a)", "(c)"]);
    });

    it("skips lookbehind groups (?<=...) and (?<!...)", () => {
      expect(extractCaptureGroups("(a)(?<=b)(c)(?<!d)")).toEqual(["(a)", "(c)"]);
    });

    it("includes named capturing groups (?<name>...)", () => {
      expect(extractCaptureGroups("(?<x>a)(b)")).toEqual(["(?<x>a)", "(b)"]);
    });

    it("skips escaped parens \\\\( and \\\\)", () => {
      expect(extractCaptureGroups("\\(a\\)(b)")).toEqual(["(b)"]);
    });

    it("skips parens inside character classes", () => {
      expect(extractCaptureGroups("[(](a)[)](b)")).toEqual(["(a)", "(b)"]);
    });

    it("returns empty array for invalid regex", () => {
      expect(extractCaptureGroups("(unclosed")).toEqual([]);
    });

    it("returns empty array for regex with no capture groups", () => {
      expect(extractCaptureGroups("foo(?:bar)")).toEqual([]);
    });

    it("handles deeply nested capture groups", () => {
      expect(extractCaptureGroups("((((a))))")).toEqual(["((((a))))", "(((a)))", "((a))", "(a)"]);
    });

    it("works with the test regex pattern", () => {
      const groups = extractCaptureGroups(TEST_REGEX_PATTERN);
      expect(groups).toHaveLength(3);
      expect(groups[0]).toBe("(TODO|FIXME|NOTE)");
      expect(groups[1]).toBe("(\\d{4}-(?:0[1-9]|1[0-2])-\\d{2})");
      expect(groups[2]).toBe("([A-Z][a-zA-Z0-9_-]{2,15})");
    });
  });
});

describe("multi-line block regex (title + bullets)", () => {
  describe("regex compilation", () => {
    it("compiles with gd flags", () => {
      expect(() => new RegExp(BLOCK_REGEX, "gd")).not.toThrow();
    });

    it("extractCaptureGroups returns 3 groups", () => {
      const groups = extractCaptureGroups(BLOCK_REGEX);
      expect(groups).toHaveLength(3);
      expect(groups[0]).toBe("((\\s*[^\\n-].*?[^:\\s])\\s*:\\n((?:-\\s+.+(?:\\n|$))+))");
      expect(groups[1]).toBe("(\\s*[^\\n-].*?[^:\\s])");
      expect(groups[2]).toBe("((?:-\\s+.+(?:\\n|$))+)");
    });
  });

  describe("valid cases — should match", () => {
    const regex = new RegExp(BLOCK_REGEX, "gd");

    it("matches a simple title with three bullets", () => {
      // Requires 3+ trailing \n: bullet (?:\n|$) eats one, trailing \n{2,} needs 2+
      const text = "\n\nMy title:\n- first bullet\n- second bullet\n- third bullet\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![1]).toBe("My title:\n- first bullet\n- second bullet\n- third bullet\n");
      expect(match![2]).toBe("My title");
      expect(match![3]).toBe("- first bullet\n- second bullet\n- third bullet\n");
    });

    it("matches an indented title with spaces", () => {
      const text = "\n\n   Another title:\n- item one\n- item two\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![2]).toBe("   Another title");
      expect(match![3]).toBe("- item one\n- item two\n");
    });

    it("matches with extra blank lines (3+ trailing)", () => {
      // 3 leading \n, 4 trailing \n — bullet eats one, \n{2,} eats 2+, last is trailing
      const text = "\n\n\nClean title:\n- bullet A\n- bullet B\n\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![2]).toBe("Clean title");
      expect(match![3]).toBe("- bullet A\n- bullet B\n");
    });

    it("matches a title with punctuation (v2.0)", () => {
      const text = "\n\nComplex title v2.0:\n- alpha\n- beta\n- gamma\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![1]).toBe("Complex title v2.0:\n- alpha\n- beta\n- gamma\n");
    });

    it("matches a title with tab indentation", () => {
      const text = "\n\n\tTabbed title:\n- bullet 1\n- bullet 2\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![2]).toBe("\tTabbed title");
      expect(match![3]).toBe("- bullet 1\n- bullet 2\n");
    });

    it("matches a title with long bullet content", () => {
      const text = "\n\nLong title:\n- This is a very long bullet line\n- Another long line\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![2]).toBe("Long title");
      expect(match![3]).toBe("- This is a very long bullet line\n- Another long line\n");
    });

    it("matches a title with mixed whitespace indentation", () => {
      const text = "\n\n   Mixed title:\n- item A\n- item B\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![2]).toBe("   Mixed title");
    });

    it("matches a title with colon embedded in the text", () => {
      // The last colon before the newline is the terminating one;
      // earlier colons are absorbed by .*?
      const text = "\n\nTitle: with extra colon:\n- item 1\n- item 2\n\n\n";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      expect(match![1]).toBe("Title: with extra colon:\n- item 1\n- item 2\n");
      expect(match![2]).toBe("Title: with extra colon");
    });

    it("captures exact text ranges when embedded in a larger document", () => {
      const text = "before\n\nTarget title:\n- bullet\n- another\n\n\nmore";
      regex.lastIndex = 0;
      const match = regex.exec(text);
      expect(match).not.toBeNull();
      // \n\n at indices 6-7 are the leading blank line, so match index = 6
      expect(match!.index).toBe(6);
      expect(match![0]).toBe("\n\nTarget title:\n- bullet\n- another\n\n\n");
      expect(match![2]).toBe("Target title");
    });
  });

  describe("invalid cases — should NOT match", () => {
    const regex = new RegExp(BLOCK_REGEX, "gd");

    it("rejects title without colon", () => {
      regex.lastIndex = 0;
      expect(regex.test("\n\nMy title\n- bullet 1\n- bullet 2\n\n\n")).toBe(false);
    });

    it("matches despite space before colon (\\s* absorbs it)", () => {
      // The regex allows whitespace before colon via \s*, so this is valid
      regex.lastIndex = 0;
      expect(regex.test("\n\nBad title :\n- item 1\n- item 2\n\n\n")).toBe(true);
    });

    it("rejects bullet list without any title (first char of line is dash)", () => {
      // [^\n-] at start of title line requires first non-whitespace char not to be dash
      regex.lastIndex = 0;
      expect(regex.test("\n\n- lonely bullet\n- another bullet\n\n\n")).toBe(false);
    });

    it("rejects title starting with a dash", () => {
      regex.lastIndex = 0;
      expect(regex.test("\n\n- Not a title:\n- item 1\n- item 2\n\n\n")).toBe(false);
    });

    it("rejects title with colon but no bullet lines after", () => {
      // Need at least one match of (?:-\s+.+(?:\n|$))+ which requires a bullet line
      regex.lastIndex = 0;
      expect(regex.test("\n\nEmpty title:\n\n\n")).toBe(false);
    });

    it("rejects single colon as title", () => {
      regex.lastIndex = 0;
      expect(regex.test("\n\n:\n\n\n")).toBe(false);
    });

    it("rejects blank line between title and first bullet", () => {
      // The regex expects \n directly after the colon, so \n\n (blank line) breaks it
      const text = "\n\nWeird title:\n\n- bullet after empty separation\n\n\n";
      regex.lastIndex = 0;
      expect(regex.test(text)).toBe(false);
    });

    it("matches despite empty bullet line (\\s+ consumes its newline)", () => {
      // \s+ can match across newlines, so the empty bullet's \n is consumed
      // by \s+ and the next bullet's content is picked up by .+
      const text = "\n\nBroken title:\n- \n- valid bullet\n\n\n";
      regex.lastIndex = 0;
      expect(regex.test(text)).toBe(true);
    });

    it("rejects only whitespace between colon and newline", () => {
      regex.lastIndex = 0;
      expect(regex.test("\n\nLonely title:\n\n\n")).toBe(false);
    });
  });
});
