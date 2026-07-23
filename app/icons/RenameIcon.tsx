import { Pencil } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function RenameIcon(props: AristoIconProps) {
  return <Pencil aria-hidden="true" focusable="false" {...props} />;
}
