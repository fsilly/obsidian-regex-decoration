import type { DecorationItem, RegexDecorationSettings } from "../../src/settings";

export const TEST_REGEX_PATTERN = "^\\[(TODO|FIXME|NOTE)\\]\\((\\d{4}-(?:0[1-9]|1[0-2])-\\d{2})\\)\\s<([A-Z][a-zA-Z0-9_-]{2,15})>$";

export const TEST_GROUP_CLASSES = ["status-tag", "due-date", "assigned-user"];

export const TEST_DECORATION_ITEM: DecorationItem = {
  title: "Test rule",
  regex: TEST_REGEX_PATTERN,
  groupClasses: [...TEST_GROUP_CLASSES],
};

export function createTestSettings(overrides?: Partial<RegexDecorationSettings>): RegexDecorationSettings {
  return {
    decorations: [TEST_DECORATION_ITEM],
    customCss: "",
    debugMode: true,
    ...overrides,
  };
}
