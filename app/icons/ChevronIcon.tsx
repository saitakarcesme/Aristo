import { ChevronDown } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function ChevronIcon(props: CheapGPTIconProps) {
  return <ChevronDown aria-hidden="true" focusable="false" {...props} />;
}
