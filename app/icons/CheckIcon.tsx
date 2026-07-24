import { Check } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function CheckIcon(props: CheapLCLIconProps) {
  return <Check aria-hidden="true" focusable="false" {...props} />;
}
