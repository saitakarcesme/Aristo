import { Copy } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function CopyIcon(props: AristoIconProps) {
  return <Copy aria-hidden="true" focusable="false" {...props} />;
}
