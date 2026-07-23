import { X } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function CloseIcon(props: CheapGPTIconProps) {
  return <X aria-hidden="true" focusable="false" {...props} />;
}
