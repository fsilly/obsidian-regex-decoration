import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

export function createEditor(doc: string, extensions: unknown[]) {
  return new EditorView({
    state: EditorState.create({
      doc,
      extensions,
    }),
  });
}
