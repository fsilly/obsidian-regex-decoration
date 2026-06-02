import { App, ButtonComponent, PluginSettingTab, Setting, TextComponent } from "obsidian";
import RegexDecorationPlugin from "./main";
import { countCaptureGroups, extractCaptureGroups } from "./regex-utils";

export type DebugMode = "off" | "verbose" | "simple";

export interface DecorationItem {
  title: string;
  regex: string;
  groupClasses: string[];
  cssClasses?: string;
  enabled?: boolean;
}

export interface RegexDecorationSettings {
  decorations: DecorationItem[];
  customCss: string;
  debugMode: DebugMode;
}

export const DEFAULT_SETTINGS: RegexDecorationSettings = {
  decorations: [],
  customCss: "",
  debugMode: "off",
};

export class RegexDecorationSettingTab extends PluginSettingTab {
  plugin: RegexDecorationPlugin;

  constructor(app: App, plugin: RegexDecorationPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("p", {
      text: "Highlight text by matching regex capture groups and applying CSS classes to each.",
    });

    new Setting(containerEl)
      .setName("Run tests")
      .setDesc("Create/open test-note.md and run the decoration test suite (results in console)")
      .addButton((button) => {
        button
          .setButtonText("Run tests")
          .setCta()
          .onClick(async () => {
            button.setDisabled(true);
            button.setButtonText("Running...");
            try {
              await this.plugin.runTests();
            } finally {
              button.setDisabled(false);
              button.setButtonText("Run tests");
            }
          });
      });

    new Setting(containerEl).setName("Global settings").setHeading();

    new Setting(containerEl)
      .setName("Debug mode")
      .setDesc("Off — no debug output | Verbose — colored borders with data overlays | Simple — group colors only")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("off", "Off")
          .addOption("verbose", "Verbose")
          .addOption("simple", "Simple")
          .setValue(this.plugin.settings.debugMode)
          .onChange(async (value) => {
            this.plugin.settings.debugMode = value as "off" | "verbose" | "simple";
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
          });
      });

    containerEl.createEl("hr", { cls: "regex-decoration-separator" });

    new Setting(containerEl).setName("Decoration rules").setHeading();

    this.plugin.settings.decorations.forEach((item, index) => {
      const card = containerEl.createDiv("regex-decoration-card");
      if (item.enabled === false) card.addClass("regex-decoration-card--disabled");
      const groupTexts = extractCaptureGroups(item.regex);
      const groupCount = groupTexts.length;

      const titleRow = card.createDiv("regex-decoration-title-row");
      const titleInput = titleRow.createEl("input", {
        type: "text",
        cls: "regex-decoration-title",
      });
      titleInput.value = item.title;
      titleInput.placeholder = "Rule name...";
      titleInput.addEventListener("input", () => {
        const dec = this.plugin.settings.decorations[index];
        if (!dec) return;
        dec.title = titleInput.value;
        void this.plugin.saveSettings();
      });

      new Setting(titleRow)
        .setName("Enabled")
        .addToggle((toggle) => {
          toggle
            .setValue(item.enabled !== false)
            .onChange(async (value) => {
              const dec = this.plugin.settings.decorations[index];
              if (!dec) return;
              dec.enabled = value;
              if (value) {
                card.removeClass("regex-decoration-card--disabled");
              } else {
                card.addClass("regex-decoration-card--disabled");
              }
              await this.plugin.saveSettings();
              await this.plugin.updateDecorations();
            });
        });

      new Setting(card)
        .setName("Regex")
        .setDesc("JavaScript regex with capture groups (...), e.g. (todo|fixme):(.*)")
        .addText((text: TextComponent) => {
          text
            .setPlaceholder("(todo|fixme):(.*)")
            .setValue(item.regex)
            .onChange(async (value) => {
              const dec = this.plugin.settings.decorations[index];
              if (!dec) return;
              dec.regex = value;
              const newGroupCount = countCaptureGroups(value);
              while (dec.groupClasses.length < newGroupCount) {
                dec.groupClasses.push("");
              }
              if (dec.groupClasses.length > newGroupCount) {
                dec.groupClasses.length = newGroupCount;
              }
              await this.plugin.saveSettings();
              await this.plugin.updateDecorations();
            });

          text.inputEl.addEventListener("blur", () => {
            setTimeout(() => this.display(), 0);
          });

          text.inputEl.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key === "Enter") {
              this.display();
            }
          });
        });

      for (let g = 0; g < groupCount; g++) {
        const groupNum = g + 1;
        const placeholder = groupTexts[g]!;
        new Setting(card)
          .setName(`Group ${groupNum}`)
          .setDesc(`Space-separated CSS class names — matches ${placeholder}`)
          .addText((text: TextComponent) => {
            text
              .setPlaceholder(placeholder)
              .setValue(item.groupClasses[g] ?? "")
              .onChange(async (value) => {
                const dec = this.plugin.settings.decorations[index];
                if (!dec) return;
                dec.groupClasses[g] = value;
                await this.plugin.saveSettings();
                await this.plugin.updateDecorations();
              });
          });
      }

      if (groupCount === 0 && item.regex) {
        card.createEl("p", {
          text: "No capture groups found. Wrap parts in (...).",
          cls: "regex-decoration-hint",
        });
      }

      new Setting(card).addButton((button) => {
        button
          .setButtonText("Remove")
          .setWarning()
          .onClick(async () => {
            if (!confirm("Delete this rule?")) return;
            this.plugin.settings.decorations.splice(index, 1);
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
            this.display();
          });
      });
    });

    new Setting(containerEl)
      .setName("Add rule")
      .addButton((button: ButtonComponent) => {
        button
          .setButtonText("Add")
          .setCta()
          .onClick(async () => {
            this.plugin.settings.decorations.push({
              title: "",
              regex: "",
              groupClasses: [],
              enabled: true,
            });
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
            this.display();
          });
      });

    containerEl.createEl("hr", { cls: "regex-decoration-separator" });

    new Setting(containerEl).setName("Custom CSS").setHeading();

    containerEl.createEl("p", {
      text: "Extra styles injected into the editor",
      cls: "regex-decoration-hint",
    });

    const textarea = containerEl.createEl("textarea", {
      cls: "regex-decoration-textarea",
    });
    textarea.placeholder = ".my-class { color: red; }";
    textarea.value = this.plugin.settings.customCss;
    textarea.rows = 10;
    textarea.addEventListener("input", () => {
      this.plugin.settings.customCss = textarea.value;
      void this.plugin.saveSettings();
      this.plugin.injectCustomCss();
    });
  }
}
