import { MarkdownView } from "obsidian";
import type RegexDecorationPlugin from "./main";
import { setDecorations, setDebugMode, forceDecorationEffect } from "./decoration";
import type { DebugMode, DecorationItem } from "./settings";

const TEST_REGEX = "^(TODO|FIXME|NOTE)\\s+(\\d{4}-(?:0[1-9]|1[0-2])-\\d{2})\\s+([A-Z][a-zA-Z0-9_-]{2,15})$";
const TEST_GROUP_CLASSES = ["status-tag", "due-date", "assigned-user"];

const COLON_REGEX = "^(.*\\S:.*)$";
const COLON_GROUP_CLASSES = ["colon-match"];

const MULTILINE_REGEX = "\\n{2,}((\\s*[^\\n-].*?[^:\\s])\\s*:\\n((?:-\\s+.+(?:\\n|$))+))\\n{2,}";
const MULTILINE_GROUP_CLASSES = ["multiline-block", "multiline-title", "multiline-items"];

export interface TestResult {
  name: string;
  description: string;
  passed: boolean;
  message: string;
}

export interface TestResults {
  suite: string;
  results: TestResult[];
  passed: number;
  failed: number;
  timestamp: number;
}

type CMView = {
  dom: HTMLElement;
  state: { doc: { toString(): string } };
  dispatch: (spec: { effects: unknown }) => void;
};

function lines(str: string): string[] {
  return str.split("\n");
}

function firstDiffLine(expected: string, actual: string): string | null {
  const eLines = lines(expected);
  const aLines = lines(actual);
  const max = Math.max(eLines.length, aLines.length);
  for (let i = 0; i < max; i++) {
    if (eLines[i] !== aLines[i]) {
      return `Line ${i + 1} differs.\n  Expected: ${JSON.stringify(eLines[i] ?? "")}\n  Actual:   ${JSON.stringify(aLines[i] ?? "")}`;
    }
  }
  return null;
}

function summarize(str: string, max: number = 80): string {
  return str.length <= max ? str : str.slice(0, max) + "...";
}

export class RegexDecorationTestBridge {
  private plugin: RegexDecorationPlugin;
  private lastResults: TestResults | null = null;

  constructor(plugin: RegexDecorationPlugin) {
    this.plugin = plugin;
  }

  private getCM(): CMView | null {
    const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) return null;
    const cm = (view.editor as unknown as Record<string, unknown>).cm;
    return cm as CMView ?? null;
  }

  private settleDOM(): Promise<void> {
    return Promise.resolve();
  }

  async runAllTests(expectedContent?: string): Promise<TestResults> {
    const cm = this.getCM();
    const results: TestResult[] = [];

    if (!cm) {
      results.push({
        name: "setup",
        description: "Checks that an active MarkdownView is open in Obsidian.",
        passed: false,
        message: "No active MarkdownView found. Open a note first.",
      });
      return this.finalize(results);
    }

    if (expectedContent !== undefined) {
      await this.testDocContent(cm, results, expectedContent);
      const last = results[results.length - 1];
      if (last && !last.passed) {
        this.finalize(results);
        return this.lastResults!;
      }
    }

    const savedDecorations = [...this.plugin.settings.decorations];
    const savedDebugMode = this.plugin.settings.debugMode;

    try {
      await this.testNormalMode(cm, results);
      await this.testDebugMode(cm, results);
      await this.testMultipleOccurrences(cm, results);
      await this.testEmptyDecorations(cm, results);
      await this.testInvalidRegex(cm, results);
      await this.testDebugEmptyTitle(cm, results);
      await this.testColonPattern(cm, results);
      await this.testMultiLineBlockPattern(cm, results);
    } finally {
      setDecorations(savedDecorations);
      setDebugMode(savedDebugMode);
      cm.dispatch({ effects: forceDecorationEffect.of(null) });
      await this.settleDOM();
    }

    return this.finalize(results);
  }

  async runTest(name: string): Promise<TestResult | null> {
    const cm = this.getCM();
    if (!cm) return { name, description: "", passed: false, message: "No active MarkdownView found." };

    const savedDecorations = [...this.plugin.settings.decorations];
    const savedDebugMode = this.plugin.settings.debugMode;

    const results: TestResult[] = [];
    const testMap: Record<string, (cm: CMView, r: TestResult[]) => Promise<void>> = {
      "normal-mode": this.testNormalMode.bind(this),
      "debug-mode": this.testDebugMode.bind(this),
      "multiple-occurrences": this.testMultipleOccurrences.bind(this),
      "empty-decorations": this.testEmptyDecorations.bind(this),
      "invalid-regex": this.testInvalidRegex.bind(this),
      "debug-empty-title": this.testDebugEmptyTitle.bind(this),
      "colon-pattern": this.testColonPattern.bind(this),
      "multiline-block": this.testMultiLineBlockPattern.bind(this),
    };

    const testFn = testMap[name];
    if (!testFn) return { name, description: "", passed: false, message: `Unknown test "${name}". Available: ${Object.keys(testMap).join(", ")}` };

    try {
      await testFn(cm, results);
    } finally {
      setDecorations(savedDecorations);
      setDebugMode(savedDebugMode);
      cm.dispatch({ effects: forceDecorationEffect.of(null) });
      await this.settleDOM();
    }

    const result = results.find(r => r.name === name) ?? results[results.length - 1];
    return result ?? { name, description: "", passed: false, message: "No result produced" };
  }

  getResults(): TestResults | null {
    return this.lastResults;
  }

  resetState(): void {
    setDecorations([]);
    setDebugMode("off");
    const cm = this.getCM();
    if (cm) {
      cm.dispatch({ effects: forceDecorationEffect.of(null) });
    }
  }

  // --- Private helpers ---

  private finalize(results: TestResult[]): TestResults {
    const r: TestResults = {
      suite: "CodeMirror 6 Rendering",
      results,
      passed: results.filter(r => r.passed).length,
      failed: results.filter(r => !r.passed).length,
      timestamp: Date.now(),
    };
    this.lastResults = r;
    return r;
  }

  private async applySettings(decorations: DecorationItem[], debug: DebugMode, cm: CMView): Promise<void> {
    setDecorations(decorations);
    setDebugMode(debug);
    cm.dispatch({ effects: forceDecorationEffect.of(null) });
    await this.settleDOM();
  }

  private getEditorContent(cm: CMView): string {
    return cm.state.doc.toString();
  }

  private knownObsidianClasses = new Set([
    "list-bullet",
    "cm-formatting",
    "cm-formatting-list",
    "cm-formatting-list-ul",
    "HyperMD-list-line",
    "cm-hmd-list-indent",
  ]);

  private isPluginClass(c: string): boolean {
    if (c.startsWith("cm-")) return false;
    if (c.startsWith("HyperMD-")) return false;
    if (this.knownObsidianClasses.has(c)) return false;
    return true;
  }

  private queryDecoSpans(cm: CMView): Element[] {
    const content = cm.dom.querySelector(".cm-content");
    if (!content) return [];
    const spans: Element[] = [];
    content.querySelectorAll("span[class]").forEach(el => {
      const classes = Array.from(el.classList).filter(c => this.isPluginClass(c));
      if (classes.length > 0) spans.push(el);
    });
    return spans;
  }

  private assert(
    results: TestResult[],
    name: string,
    description: string,
    passed: boolean,
    message: string,
  ): void {
    results.push({ name, description, passed, message });
  }

  // --- Test suites ---

  private async testNormalMode(cm: CMView, results: TestResult[]): Promise<void> {
    const ruleDesc = `regex=/${TEST_REGEX}/, classes=[${TEST_GROUP_CLASSES.join(", ")}], debug=off`;
    await this.applySettings(
      [{ title: "Test rule", regex: TEST_REGEX, groupClasses: TEST_GROUP_CLASSES }],
      "off",
      cm,
    );

    const spans = this.queryDecoSpans(cm);

    this.assert(
      results,
      "normal-mode: status-tag CSS class exists",
      `Sets ${ruleDesc}. Checks that .status-tag decoration span exists in the editor DOM on the first capture group (TODO|FIXME|NOTE).`,
      spans.some(s => s.classList.contains("status-tag")),
      spans.some(s => s.classList.contains("status-tag"))
        ? "Found .status-tag in editor DOM"
        : "No .status-tag found in editor DOM",
    );

    this.assert(
      results,
      "normal-mode: due-date CSS class exists",
      `Sets ${ruleDesc}. Checks that .due-date decoration span exists on the second capture group (ISO date).`,
      spans.some(s => s.classList.contains("due-date")),
      spans.some(s => s.classList.contains("due-date"))
        ? "Found .due-date in editor DOM"
        : "No .due-date found in editor DOM",
    );

    this.assert(
      results,
      "normal-mode: assigned-user CSS class exists",
      `Sets ${ruleDesc}. Checks that .assigned-user decoration span exists on the third capture group (@username).`,
      spans.some(s => s.classList.contains("assigned-user")),
      spans.some(s => s.classList.contains("assigned-user"))
        ? "Found .assigned-user in editor DOM"
        : "No .assigned-user found in editor DOM",
    );

    if (spans.some(s => s.classList.contains("status-tag"))) {
      const statusTag = spans.find(s => s.classList.contains("status-tag"))!;
      this.assert(
        results,
        "normal-mode: status-tag covers 'TODO'",
        `Sets ${ruleDesc}. Verifies the .status-tag span's text content is exactly "TODO" (the first capture group value).`,
        statusTag.textContent === "TODO",
        `Expected "TODO" but got "${statusTag.textContent}"`,
      );
    }

    if (spans.some(s => s.classList.contains("due-date"))) {
      const dueDate = spans.find(s => s.classList.contains("due-date"))!;
      this.assert(
        results,
        "normal-mode: due-date covers date",
        `Sets ${ruleDesc}. Verifies the .due-date span's text content is exactly "2025-05-29" (the second capture group value).`,
        dueDate.textContent === "2025-05-29",
        `Expected "2025-05-29" but got "${dueDate.textContent}"`,
      );
    }

    if (spans.some(s => s.classList.contains("assigned-user"))) {
      const user = spans.find(s => s.classList.contains("assigned-user"))!;
      this.assert(
        results,
        "normal-mode: assigned-user covers Alice_42",
        `Sets ${ruleDesc}. Verifies the .assigned-user span's text content is exactly "Alice_42" (the third capture group value).`,
        user.textContent === "Alice_42",
        `Expected "Alice_42" but got "${user.textContent}"`,
      );
    }

    const decoClasses = ["status-tag", "due-date", "assigned-user"];
    const decoSpans = spans.filter(s => decoClasses.some(c => s.classList.contains(c)));
    this.assert(
      results,
      "normal-mode: exactly 3 decorated spans",
      `Sets ${ruleDesc}. Expects exactly 3 decoration spans (one per capture group) on the matching line. Non-matching lines should not produce decorations.`,
      decoSpans.length === 3,
      `Expected 3 decorated spans but found ${decoSpans.length}. Content: "${summarize(this.getEditorContent(cm))}"`,
    );
  }

  private async testDebugMode(cm: CMView, results: TestResult[]): Promise<void> {
    const ruleDesc = `regex=/${TEST_REGEX}/, classes=[${TEST_GROUP_CLASSES.join(", ")}], debug=verbose`;
    await this.applySettings(
      [{ title: "Test rule", regex: TEST_REGEX, groupClasses: TEST_GROUP_CLASSES }],
      "verbose",
      cm,
    );

    const spans = this.queryDecoSpans(cm);

    const hasOuter = spans.some(s => s.classList.contains("regex-debug-outer"));
    this.assert(
      results,
      "debug-mode: regex-debug-outer exists",
      `Sets ${ruleDesc}. Checks that .regex-debug-outer wrapper span exists around the full match. This debug class is only injected when debug mode is on.`,
      hasOuter,
      hasOuter ? "Found regex-debug-outer" : "No regex-debug-outer found",
    );

    for (let g = 1; g <= 3; g++) {
      const cls = `regex-debug-group-${g}`;
      const found = spans.some(s => s.classList.contains(cls));
      this.assert(
        results,
        `debug-mode: ${cls} exists`,
        `Sets ${ruleDesc}. Checks that group-specific debug class .${cls} exists for capture group ${g}.`,
        found,
        found ? `Found ${cls}` : `No ${cls} found`,
      );
    }

    const outer = spans.find(s => s.classList.contains("regex-debug-outer"));
    if (outer) {
      this.assert(
        results,
        "debug-mode: data-rule on outer span",
        `Sets ${ruleDesc}. Verifies the outer debug span's data-rule attribute matches the rule title "Test rule".`,
        (outer as HTMLElement).dataset.rule === "Test rule",
        `Expected data-rule="Test rule" but got "${(outer as HTMLElement).dataset.rule}"`,
      );
      this.assert(
        results,
        "debug-mode: data-regex on outer span",
        `Sets ${ruleDesc}. Verifies the outer debug span's data-regex attribute matches the test regex pattern.`,
        (outer as HTMLElement).dataset.regex === TEST_REGEX,
        "Expected data-regex to match TEST_REGEX",
      );
    }

    for (let g = 1; g <= 3; g++) {
      const cls = `regex-debug-group-${g}`;
      const el = spans.find(s => s.classList.contains(cls)) as HTMLElement | undefined;
      if (el) {
        this.assert(
          results,
          `debug-mode: data-rule on group ${g}`,
          `Sets ${ruleDesc}. Verifies the group ${g} debug span's data-rule attribute matches the rule title.`,
          el.dataset.rule === "Test rule",
          `Expected data-rule="Test rule" but got "${el.dataset.rule}"`,
        );
        this.assert(
          results,
          `debug-mode: data-group on group ${g}`,
          `Sets ${ruleDesc}. Verifies the group ${g} debug span's data-group attribute equals "${g}".`,
          el.dataset.group === String(g),
          `Expected data-group="${g}" but got "${el.dataset.group}"`,
        );
      }
    }

    if (outer) {
      const hasGroupClass = outer.classList.contains("regex-debug-group");
      this.assert(
        results,
        "debug-mode: outer span lacks regex-debug-group",
        `Sets ${ruleDesc}. Confirms the outer wrapper span does NOT have .regex-debug-group (that class is reserved for per-group spans).`,
        !hasGroupClass,
        !hasGroupClass
          ? "Outer span correctly lacks regex-debug-group"
          : "Outer span should not have regex-debug-group",
      );
    }

    const genericGroups = spans.filter(s => s.classList.contains("regex-debug-group"));
    this.assert(
      results,
      "debug-mode: at least 3 regex-debug-group spans",
      `Sets ${ruleDesc}. Expects at least 3 .regex-debug-group spans (one per capture group).`,
      genericGroups.length >= 3,
      `Expected >=3 regex-debug-group spans, found ${genericGroups.length}`,
    );
  }

  private async testMultipleOccurrences(cm: CMView, results: TestResult[]): Promise<void> {
    await this.applySettings(
      [{ title: "", regex: "(TODO|FIXME)", groupClasses: ["tag-match"] }],
      "off",
      cm,
    );

    const spans = this.queryDecoSpans(cm);
    const tagSpans = spans.filter(s => s.classList.contains("tag-match"));
    this.assert(
      results,
      "multiple-occurrences: tag-match spans found",
      `Sets a simple unanchored regex (TODO|FIXME) with class "tag-match", debug=off. Tests that the decoration engine handles regexes that match multiple times across the document. Expects at least 1 match for TODO/FIXME occurrences.`,
      tagSpans.length >= 1,
      tagSpans.length > 0
        ? `Found ${tagSpans.length} tag-match spans`
        : "No tag-match spans found — editor may not contain TODO/FIXME",
    );
  }

  private async testEmptyDecorations(cm: CMView, results: TestResult[]): Promise<void> {
    await this.applySettings([], "off", cm);
    const spans = this.queryDecoSpans(cm);
    this.assert(
      results,
      "empty-decorations: no spans when no rules",
      `Sets an empty decoration rule list, debug=off. Verifies that clearing all decoration rules removes all decoration spans from the editor DOM. Expects 0 spans with non-cm classes.`,
      spans.length === 0,
      spans.length === 0
        ? "No decoration spans (correct)"
        : `Found ${spans.length} decoration spans when none expected. Classes found: ${[...new Set(Array.from(spans.flatMap(s => Array.from(s.classList).filter(c => !c.startsWith("cm-"))))).values()].join(", ")}`,
    );
  }

  private async testInvalidRegex(cm: CMView, results: TestResult[]): Promise<void> {
    let threw = false;
    try {
      await this.applySettings(
        [{ title: "", regex: "[invalid", groupClasses: [] }],
        "off",
        cm,
      );
    } catch {
      threw = true;
    }
    this.assert(
      results,
      "invalid-regex: malformed regex does not throw",
      `Sets a deliberately malformed regex "[invalid" with debug=off. Verifies the plugin handles invalid regex patterns gracefully without throwing an exception — they should be silently skipped.`,
      !threw,
      threw ? "Invalid regex threw an error" : "Invalid regex silently skipped",
    );
  }

  private async testDocContent(cm: CMView, results: TestResult[], expected: string): Promise<void> {
    const actual = cm.state.doc.toString();
    const pass = actual === expected;
    const diff = pass ? null : firstDiffLine(expected, actual);
    this.assert(
      results,
      "doc-content: editor matches test-note.md",
      `Compares the current editor document content against the expected test-note.md fixture. This is a prerequisite check — if the content does not match, the fixture was not loaded correctly and all decoration tests may produce unreliable results.`,
      pass,
      pass
        ? `Editor content matches (${actual.length} chars, ${lines(actual).length} lines)`
        : `Content mismatch: expected ${expected.length} chars, got ${actual.length} chars. ${diff ?? ""}`,
    );
  }

  private async testDebugEmptyTitle(cm: CMView, results: TestResult[]): Promise<void> {
    await this.applySettings(
      [{ title: "", regex: TEST_REGEX, groupClasses: TEST_GROUP_CLASSES }],
      "verbose",
      cm,
    );

    const spans = this.queryDecoSpans(cm);
    const outer = spans.find(s => s.classList.contains("regex-debug-outer")) as HTMLElement | undefined;
    this.assert(
      results,
      "debug-empty-title: data-rule falls back to regex",
      `Sets the test regex with an empty title (title=""), debug=on. Verifies that when a rule has no title, the data-rule attribute on debug spans falls back to the full regex pattern instead of showing an empty value.`,
      outer?.dataset.rule === TEST_REGEX,
      outer
        ? `Expected data-rule="${TEST_REGEX}" but got "${outer.dataset.rule}"`
        : "No outer span found",
    );
  }

  private async testColonPattern(cm: CMView, results: TestResult[]): Promise<void> {
    const ruleDesc = `regex=/${COLON_REGEX}/, classes=[${COLON_GROUP_CLASSES.join(", ")}], debug=off`;
    await this.applySettings(
      [{ title: "Colon test", regex: COLON_REGEX, groupClasses: COLON_GROUP_CLASSES }],
      "off",
      cm,
    );

    const spans = this.queryDecoSpans(cm);
    const colonSpans = spans.filter(s => s.classList.contains("colon-match"));

    this.assert(
      results,
      "colon-pattern: at least one colon-match span",
      `Sets ${ruleDesc}. Checks that the single-line colon pattern produces at least one decoration span matching lines like "Status: active".`,
      colonSpans.length >= 1,
      colonSpans.length > 0
        ? `Found ${colonSpans.length} colon-match spans`
        : "No colon-match spans found",
    );

    if (colonSpans.length > 0) {
      this.assert(
        results,
        "colon-pattern: span contains a colon",
        `Sets ${ruleDesc}. Verifies the first colon-match span's text contains a colon character.`,
        colonSpans[0]!.textContent?.includes(":") === true,
        `Expected colon in text but got "${colonSpans[0]!.textContent}"`,
      );
    }
  }

  private async testMultiLineBlockPattern(cm: CMView, results: TestResult[]): Promise<void> {
    const ruleDesc = `regex=/${MULTILINE_REGEX}/, classes=[${MULTILINE_GROUP_CLASSES.join(", ")}], debug=off`;
    await this.applySettings(
      [{ title: "Multiline test", regex: MULTILINE_REGEX, groupClasses: MULTILINE_GROUP_CLASSES }],
      "off",
      cm,
    );

    const spans = this.queryDecoSpans(cm);

    for (const cls of MULTILINE_GROUP_CLASSES) {
      const found = spans.some(s => s.classList.contains(cls));
      this.assert(
        results,
        `multiline-block: ${cls} class exists`,
        `Sets ${ruleDesc}. Checks that a decoration span with .${cls} exists in the editor DOM.`,
        found,
        found
          ? `Found .${cls} in editor DOM`
          : `No .${cls} found in editor DOM`,
      );
    }

    const multilineSpans = spans.filter(s =>
      MULTILINE_GROUP_CLASSES.some(c => s.classList.contains(c))
    );
    this.assert(
      results,
      "multiline-block: at least one decorated span",
      `Sets ${ruleDesc}. Expects at least one decoration span for the multi-line block pattern matching heading-bullet groups.`,
      multilineSpans.length >= 1,
      `Expected at least 1 multiline decoration span, found ${multilineSpans.length}`,
    );
  }
}
