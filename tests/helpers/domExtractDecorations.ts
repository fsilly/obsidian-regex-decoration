import { EditorView } from "@codemirror/view";

export interface DecoratedSpan {
  text: string;
  classes: string[];
}

export function domExtractDecorations(view: EditorView): DecoratedSpan[] {
  const results: DecoratedSpan[] = [];
  const content = view.dom.querySelector(".cm-content");
  if (!content) return results;

  content.querySelectorAll("span[class]").forEach((el) => {
    const classes = Array.from(el.classList).filter(
      (c) => typeof c === "string" && !c.startsWith("cm-"),
    );
    if (classes.length > 0) {
      results.push({
        text: el.textContent ?? "",
        classes,
      });
    }
  });

  return results;
}
