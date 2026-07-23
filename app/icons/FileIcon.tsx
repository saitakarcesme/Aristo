import { FileText } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function FileIcon(props: CheapGPTIconProps) {
  return <FileText aria-hidden="true" focusable="false" {...props} />;
}
