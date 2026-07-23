import { Paperclip } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function PaperclipIcon(props: CheapGPTIconProps) {
  return <Paperclip aria-hidden="true" focusable="false" {...props} />;
}
