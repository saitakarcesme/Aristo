import { FileText } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function FileIcon(props: AristoIconProps) {
  return <FileText aria-hidden="true" focusable="false" {...props} />;
}
