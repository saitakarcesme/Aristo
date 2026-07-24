import { Paperclip } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function PaperclipIcon(props: CheapLCLIconProps) {
  return <Paperclip aria-hidden="true" focusable="false" {...props} />;
}
