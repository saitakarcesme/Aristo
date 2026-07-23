import { Check } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function CheckIcon(props: AristoIconProps) {
  return <Check aria-hidden="true" focusable="false" {...props} />;
}
