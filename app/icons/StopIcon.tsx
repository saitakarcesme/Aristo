import { Square } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function StopIcon(props: AristoIconProps) {
  return <Square aria-hidden="true" focusable="false" {...props} />;
}
