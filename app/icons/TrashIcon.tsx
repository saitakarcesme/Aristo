import { Trash2 } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function TrashIcon(props: AristoIconProps) {
  return <Trash2 aria-hidden="true" focusable="false" {...props} />;
}
