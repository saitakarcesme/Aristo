import { Trash2 } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function TrashIcon(props: CheapGPTIconProps) {
  return <Trash2 aria-hidden="true" focusable="false" {...props} />;
}
