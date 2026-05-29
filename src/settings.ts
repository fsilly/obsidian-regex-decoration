import { App, ButtonComponent, PluginSettingTab, Setting, TextAreaComponent, TextComponent } from "obsidian";
import RegexDecorationPlugin from "./main";

export interface DecorationItem {
  regex: string;
  cssClasses: string;
}

export interface RegexDecorationSettings {
  decorations: DecorationItem[];
  customCss: string;
}

export const DEFAULT_SETTINGS: RegexDecorationSettings = {
  decorations: [],
  customCss: "",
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
              regex: "",
              cssClasses: "",
            });
            await this.plugin.saveSettings();
            await this.plugin.updateDecorations();
            this.display();
          });
      });

    this.plugin.settings.decorations.forEach((item, index) => {
      const wrapper = containerEl.createDiv("decoration-item");

      new Setting(wrapper)
        .setName(`Decoration ${index + 1}`)
        .setHeading();

      new Setting(wrapper)
        .setName("Regex pattern")
        .addText((text: TextComponent) => {
          text
            .setPlaceholder("(todo|fixme):(.*)")
            .setValue(item.regex)
            .onChange(async (value) => {
              const dec = this.plugin.settings.decorations[index];
              if (!dec) return;
              dec.regex = value;
              await this.plugin.saveSettings();
              await this.plugin.updateDecorations();
            });
        });

      new Setting(wrapper)
        .setName("CSS classes")
        .addText((text: TextComponent) => {
          text
            .setPlaceholder("Red bold highlight")
            .setValue(item.cssClasses)
            .onChange(async (value) => {
              const dec = this.plugin.settings.decorations[index];
              if (!dec) return;
              dec.cssClasses = value;
              await this.plugin.saveSettings();
              await this.plugin.updateDecorations();
            });
        });

      new Setting(wrapper).addButton((button) => {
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

      wrapper.createEl("hr");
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
