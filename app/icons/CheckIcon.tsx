import { Check } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function CheckIcon(props: CheapGPTIconProps) {
  return <Check aria-hidden="true" focusable="false" {...props} />;
}
