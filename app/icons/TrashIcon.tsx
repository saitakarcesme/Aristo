import { Trash2 } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function TrashIcon(props: CheapLCLIconProps) {
  return <Trash2 aria-hidden="true" focusable="false" {...props} />;
}
