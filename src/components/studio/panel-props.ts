import type { Editor } from "./hooks/use-editor";
import type { StudioActions } from "./hooks/use-studio-actions";
import type { StudioProps } from "./types";

/** Every part of the studio is given the same three things. */
export interface PanelProps {
  props: StudioProps;
  editor: Editor;
  actions: StudioActions;
}
