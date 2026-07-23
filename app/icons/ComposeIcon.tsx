import { SquarePen } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function ComposeIcon(props: AristoIconProps) {
  return <SquarePen aria-hidden="true" focusable="false" {...props} />;
}
