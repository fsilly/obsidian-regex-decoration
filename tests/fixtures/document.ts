export const TEST_DOCUMENT_LINES = [
  "[TODO](2025-05-29) <Alice_42>",
  "[TODO](25-05-29) <Alice_42>",
  "[TODO](2025/05/29) <Alice_42>",
  "[TODO] (2025-05-29) <Alice_42>",
  "[TODO](2025-05-29)<Alice_42>",
  "[TODO](2025-05-29) <alice_42>",
  "[TODO](2025-05-29) <Al>",
  "[T0DO](2025-05-29) <Alice_42>",
  "[TODO](2025-05-29) <Alice 42>",
  "[TODO](2025-05-29) Alice_42",
  "TODO(2025-05-29) <Alice_42>",
  "[NOTE](2025-13-29) <Alice_42>",
];

export const TEST_DOCUMENT = TEST_DOCUMENT_LINES.join("\n");
