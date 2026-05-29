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

    new Setting(containerEl)
      .setName("Decoration rules")
      .setHeading();

    new Setting(containerEl)
      .setName("Add decoration")
      .setDesc("Add a new regex pattern with CSS classes")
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

    new Setting(containerEl)
      .setName("Debug mode")
      .setDesc("When enabled, draw ugly rectangle borders around all matched regex patterns and their capture groups")
      .addToggle((toggle) => {
        toggle
          .setValue(this.plugin.settings.debugMode)
          .onChange(async (value) => {
            this.plugin.settings.debugMode = value;
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
          });
      });

    this.plugin.settings.decorations.forEach((item, index) => {
      const card = containerEl.createDiv("regex-decoration-card");
      const groupCount = countCaptureGroups(item.regex);

      new Setting(card)
        .setName(`Decoration ${index + 1}`)
        .setHeading();

      const titleSetting = new Setting(card)
        .setName("Title")
        .setDesc("Optional label (display only)")
        .addText((text: TextComponent) => {
          text
            .setPlaceholder("My rule")
            .setValue(item.title)
            .onChange(async (value) => {
              const dec = this.plugin.settings.decorations[index];
              if (!dec) return;
              dec.title = value;
              await this.plugin.saveSettings();
            });
        });

      new Setting(card)
        .setName("Regex pattern")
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
              this.display();
            });
        });

      for (let g = 0; g < groupCount; g++) {
        const groupNum = g + 1;
        new Setting(card)
          .setName(`Group ${groupNum} CSS classes`)
          .setDesc(`CSS classes for capture group ${groupNum}`)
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
          text: "No capture groups found in regex. Add (...)-groups to decorate.",
          cls: "regex-decoration-hint",
        });
      }

      new Setting(card).addButton((button) => {
        button
          .setButtonText("Remove")
          .setWarning()
          .onClick(async () => {
            this.plugin.settings.decorations.splice(index, 1);
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
            this.display();
          });
      });
    });

    new Setting(containerEl)
      .setName("Custom CSS")
      .setDesc("Additional CSS injected by the plugin")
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
