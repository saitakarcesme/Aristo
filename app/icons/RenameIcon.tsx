import { Pencil } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function RenameIcon(props: CheapGPTIconProps) {
  return <Pencil aria-hidden="true" focusable="false" {...props} />;
}
