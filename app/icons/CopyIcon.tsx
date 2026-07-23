import { Copy } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function CopyIcon(props: CheapGPTIconProps) {
  return <Copy aria-hidden="true" focusable="false" {...props} />;
}
