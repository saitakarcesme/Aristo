import { FileText } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function FileIcon(props: CheapLCLIconProps) {
  return <FileText aria-hidden="true" focusable="false" {...props} />;
}
