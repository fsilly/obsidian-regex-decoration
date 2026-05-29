import { MarkdownView, Plugin } from "obsidian";
import { DEFAULT_SETTINGS, RegexDecorationSettings, RegexDecorationSettingTab } from "./settings";
import { forceDecorationEffect, regexDecorationPlugin, setDecorations, setDebugMode } from "./decoration";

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
