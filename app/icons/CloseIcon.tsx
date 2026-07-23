import { X } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function CloseIcon(props: AristoIconProps) {
  return <X aria-hidden="true" focusable="false" {...props} />;
}
