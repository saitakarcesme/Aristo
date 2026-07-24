import { Copy } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function CopyIcon(props: CheapLCLIconProps) {
  return <Copy aria-hidden="true" focusable="false" {...props} />;
}
