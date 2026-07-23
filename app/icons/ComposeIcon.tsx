import { SquarePen } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function ComposeIcon(props: CheapGPTIconProps) {
  return <SquarePen aria-hidden="true" focusable="false" {...props} />;
}
