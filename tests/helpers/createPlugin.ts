import type { DecorationItem } from "../../src/settings";
import { extractDecorations, type DecorationInfo } from "./extractDecorations";

interface TestPluginSettings {
  decorations: DecorationItem[];
  debugMode: boolean;
}

const DEFAULT_SETTINGS: TestPluginSettings = {
  decorations: [],
  debugMode: false,
};

export interface TestPlugin {
  settings: TestPluginSettings;
  decorate(text: string): DecorationInfo[];
  setDebugMode(enabled: boolean): void;
  setDecorations(regex: string, groupClasses: string[]): void;
}

export function createPlugin(settings?: Partial<TestPluginSettings>): TestPlugin {
  const pluginSettings: TestPluginSettings = {
    ...DEFAULT_SETTINGS,
    ...settings,
  };

  return {
    get settings() {
      return pluginSettings;
    },
    set settings(s: TestPluginSettings) {
      Object.assign(pluginSettings, s);
    },
    decorate(text: string): DecorationInfo[] {
      return extractDecorations(text, pluginSettings.decorations, pluginSettings.debugMode);
    },
    setDebugMode(enabled: boolean): void {
      pluginSettings.debugMode = enabled;
    },
    setDecorations(regex: string, groupClasses: string[]): void {
      pluginSettings.decorations = [{ title: "", regex, groupClasses }];
    },
  };
}
