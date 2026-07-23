import { Paperclip } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function PaperclipIcon(props: AristoIconProps) {
  return <Paperclip aria-hidden="true" focusable="false" {...props} />;
}
