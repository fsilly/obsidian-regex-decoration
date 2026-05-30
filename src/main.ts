import { MarkdownView, Plugin, TFile } from "obsidian";
import { DEFAULT_SETTINGS, RegexDecorationSettings, RegexDecorationSettingTab } from "./settings";
import { forceDecorationEffect, regexDecorationPlugin, setDecorations, setDebugMode } from "./decoration";
import { RegexDecorationTestBridge, type TestResults } from "./test-bridge";

const TEST_NOTE_PATH = "test-note.md";

const TEST_NOTE_CONTENT = [
  "# Regex Decoration — Test File",
  "",
  "## Fixture: `^\\[(TODO|FIXME|NOTE)\\]\\((\\d{4}-(?:0[1-9]|1[0-2])-\\d{2})\\)\\s<([A-Z][a-zA-Z0-9_-]{2,15})>$`",
  "",
  "### Should match (line 1):",
  "[TODO](2025-05-29) @Alice_42",
  "",
  "### Should NOT match (lines 2-12):",
  "[TODO](25-05-29) @Alice_42",
  "[TODO](2025/05/29) @Alice_42",
  "[TODO] (2025-05-29) @Alice_42",
  "[TODO](2025-05-29)@Alice_42",
  "[TODO](2025-05-29) @alice_42",
  "[TODO](2025-05-29) @Al",
  "[T0DO](2025-05-29) @Alice_42",
  "[TODO](2025-05-29) @Alice 42",
  "[TODO](2025-05-29) Alice_42",
  "TODO(2025-05-29) @Alice_42",
  "[NOTE](2025-13-29) @Alice_42",
  "",
  "---",
  "",
  "## Single-line pattern: `^(.*\\S:.*)$`",
  "",
  "### Should match (colon preceded by non-whitespace):",
  "Status: active",
  "Note: this is a note",
  "Header: some value",
  "Assignee: Alice",
  "Due: 2025-06-01",
  "Priority: high",
  "Labels: bug, feature",
  "Estimate: 3d",
  "URL: https://example.com",
  "",
  "### Should NOT match (no colon, or colon at start, or only whitespace before colon):",
  "- bullet item",
  "plain text without any colon",
  ": leading colon fails",
  "trailing colon:",
  "bareword",
  "whitespace before colon :",
  "",
  "---",
  "",
  "## Multi-line block: `\\n{2,}((\\s*[^\\n-].*?[^:\\s])\\s*:\\n((?:-\\s+.+(?:\\n|$))+))\\n{2,}`",
  "",
  "### Block A:",
  "",
  "Important Feature:",
  "- implement login",
  "- add tests",
  "- review PR",
  "",
  "Some text between blocks.",
  "",
  "### Block B:",
  "",
  "Bug Fixes:",
  "- fix crash on startup",
  "- patch memory leak",
  "- update dependencies",
  "",
  "More text.",
  "",
  "### Block C:",
  "",
  "   Indented Title:",
  "- item one",
  "- item two",
  "",
  "End of blocks.",
  "",
  "---",
  "",
  "## Mixed content",
  "",
  "Single-line note: this has a colon",
  "This line has: a colon too",
  "- a bullet (no colon match)",
  "",
  "Project Status:",
  "- design complete",
  "- code review pending",
  "",
  "Final note: done",
  "",
  "---",
  "",
  "## Edge cases",
  "",
  "### Single bullet:",
  "",
  "Minimal:",
  "- just one item",
  "",
  "### Two bullets:",
  "",
  "Standard:",
  "- first",
  "- second",
  "",
  "### No trailing blank line (should NOT match):",
  "",
  "No Gap After:",
  "- this one",
  "- won't match",
].join("\n");

export default class RegexDecorationPlugin extends Plugin {
  settings: RegexDecorationSettings;
  private styleEl: HTMLStyleElement | null = null;

  async onload() {
    console.debug("RegexDecoration: plugin loading");
    await this.loadSettings();

    console.debug("RegexDecoration: registering editor extension", this.settings);
    setDebugMode(this.settings.debugMode);
    setDecorations(this.settings.decorations);
    this.registerEditorExtension(regexDecorationPlugin());
    this.addSettingTab(new RegexDecorationSettingTab(this.app, this));

    this.injectCustomCss();

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        void this.updateDecorations();
      })
    );

    const bridge = new RegexDecorationTestBridge(this);
    (window as unknown as Record<string, unknown>).__regexDecorationTestBridge = bridge;
    console.debug("RegexDecoration: test bridge exposed on window.__regexDecorationTestBridge");

    console.debug("RegexDecoration: plugin loaded");
  }

  onunload() {
    console.debug("RegexDecoration: plugin unloading");
    this.removeCustomCss();
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData() as Partial<RegexDecorationSettings>);
    for (const item of this.settings.decorations) {
      if (!item.groupClasses) item.groupClasses = [];
      if (!item.title) item.title = "";
      if (item.enabled === undefined) item.enabled = true;
    }
    console.debug("RegexDecoration: settings loaded", this.settings);
  }

  async saveSettings() {
    await this.saveData(this.settings);
    console.debug("RegexDecoration: settings saved", this.settings);
  }

  async updateDecorations() {
    console.debug("RegexDecoration: updating decorations", this.settings);
    setDebugMode(this.settings.debugMode);
    setDecorations(this.settings.decorations);
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view instanceof MarkdownView) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
        const editor = leaf.view.editor as any;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        if (editor.cm) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
          editor.cm.dispatch({ effects: forceDecorationEffect.of(null) });
        }
      }
    });
  }

  async runTests() {
    let file = this.app.vault.getAbstractFileByPath(TEST_NOTE_PATH);
    if (file instanceof TFile) {
      await this.app.vault.modify(file, TEST_NOTE_CONTENT);
    } else {
      file = await this.app.vault.create(TEST_NOTE_PATH, TEST_NOTE_CONTENT);
    }

    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file as TFile);

    let cm: unknown = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 100));
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (view) {
        cm = (view.editor as unknown as Record<string, unknown>).cm;
        if (cm) break;
      }
    }
    if (!cm) {
      console.clear();
      console.error("[RegexDecoration] Could not open test note");
      return;
    }
    await new Promise((r) => setTimeout(r, 300));

    console.clear();
    const bridge = new RegexDecorationTestBridge(this);
    const results = await bridge.runAllTests(TEST_NOTE_CONTENT);
    this.printTestResults(results);
    void this.saveTestLog(results);
  }

  private printTestResults(results: TestResults): void {
    const passed = results.results.filter((r) => r.passed);
    const failed = results.results.filter((r) => !r.passed);
    console.log("%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━", "font-weight:bold");
    console.log("%c  Regex Decoration \u2014 Test Suite Results", "font-weight:bold;font-size:14px");
    console.log("%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━", "font-weight:bold");
    console.log("");
    for (const r of passed) {
      console.log(`%c  PASS  %c${r.name}`, "color:#00c853;font-weight:bold", "color:inherit");
      console.log(`        ${r.description}`);
    }
    for (const r of failed) {
      console.log(`%c  FAIL  %c${r.name}`, "color:#ff1744;font-weight:bold", "color:inherit");
      console.log(`        ${r.description}`);
      console.log(`        %c${r.message}`, "color:#ff6b6b");
    }
    console.log("");
    const total = results.passed + results.failed;
    console.log(
      `  Summary: %c${results.passed} passed%c, ${results.failed} failed (${total} total)`,
      "color:#00c853;font-weight:bold",
      "color:inherit",
    );
    console.log(`  Suite: ${results.suite}`);
    console.log("");
    console.log("%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━", "font-weight:bold");
    console.log(`%c  Log file written to plugin folder`, "color:#888");
  }

  private async saveTestLog(results: TestResults): Promise<string | null> {
    try {
      const logsFolder = `${this.app.vault.configDir}/plugins/${this.manifest.id}/logs`;
      const adapter = this.app.vault.adapter;
      if (!(await adapter.exists(logsFolder))) {
        await adapter.mkdir(logsFolder);
      }
      const iso = new Date(results.timestamp).toISOString().replace(/[:.]/g, "-");
      const logFile = `${logsFolder}/test-run-${iso}.json`;
      await adapter.write(logFile, JSON.stringify(results, null, 2) + "\n");
      return logFile;
    } catch {
      return null;
    }
  }

  injectCustomCss() {
    this.removeCustomCss();
    if (this.settings.customCss) {
      console.debug("RegexDecoration: injecting custom CSS", this.settings.customCss.slice(0, 80));
      // eslint-disable-next-line obsidianmd/no-forbidden-elements
      this.styleEl = document.createElement("style");
      this.styleEl.id = "regex-decoration-custom-css";
      this.styleEl.textContent = this.settings.customCss;
      document.head.appendChild(this.styleEl);
    }
  }

  private removeCustomCss() {
    if (this.styleEl) {
      console.debug("RegexDecoration: removing custom CSS");
      this.styleEl.remove();
      this.styleEl = null;
    }
  }
}
