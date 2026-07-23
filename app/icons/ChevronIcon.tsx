import { ChevronDown } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function ChevronIcon(props: AristoIconProps) {
  return <ChevronDown aria-hidden="true" focusable="false" {...props} />;
}
