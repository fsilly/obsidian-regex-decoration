import { App, ButtonComponent, PluginSettingTab, Setting, TextAreaComponent, TextComponent } from "obsidian";
import RegexDecorationPlugin from "./main";

export interface DecorationItem {
  title: string;
  regex: string;
  groupClasses: string[];
}

export interface RegexDecorationSettings {
  decorations: DecorationItem[];
  customCss: string;
  debugMode: boolean;
}

export const DEFAULT_SETTINGS: RegexDecorationSettings = {
  decorations: [],
  customCss: "",
  debugMode: false,
};

function countCaptureGroups(regexStr: string): number {
  try {
    new RegExp(regexStr);
  } catch {
    return 0;
  }
  let s = regexStr.replace(/\[(?:[^\]\\]|\\.)*\]/g, "");
  s = s.replace(/\(\?[:=!<]/g, " ");
  let count = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\") {
      i++;
    } else if (s[i] === "(") {
      count++;
    }
  }
  return count;
}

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

    new Setting(containerEl).setName("Global settings").setHeading();

    new Setting(containerEl)
      .setName("Debug mode")
      .setDesc("Colored borders around matches")
      .addToggle((toggle) => {
        toggle
          .setValue(this.plugin.settings.debugMode)
          .onChange(async (value) => {
            this.plugin.settings.debugMode = value;
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
          });
      });

    new Setting(containerEl).setName("Decoration rules").setHeading();

    this.plugin.settings.decorations.forEach((item, index) => {
      const card = containerEl.createDiv("regex-decoration-card");
      const groupCount = countCaptureGroups(item.regex);

      const titleInput = card.createEl("input", {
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
        new Setting(card)
          .setName(`Group ${groupNum}`)
          .setDesc("Space-separated CSS class names, e.g. highlight bold")
          .addText((text: TextComponent) => {
            text
              .setPlaceholder("class1 class2")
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
            });
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
            this.display();
          });
      });

    new Setting(containerEl).setName("Custom CSS").setHeading();

    containerEl.createEl("p", {
      text: "Extra styles injected into the editor",
      cls: "regex-decoration-hint",
    });

    new Setting(containerEl)
      .addTextArea((text: TextAreaComponent) => {
        text
          .setPlaceholder(".my-class { color: red; }")
          .setValue(this.plugin.settings.customCss)
          .onChange(async (value) => {
            this.plugin.settings.customCss = value;
            await this.plugin.saveSettings();
            this.plugin.injectCustomCss();
          });
        text.inputEl.rows = 10;
        text.inputEl.addClass("regex-decoration-textarea");
      });
  }
}
