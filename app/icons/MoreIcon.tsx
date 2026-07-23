import { Ellipsis } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function MoreIcon(props: AristoIconProps) {
  return <Ellipsis aria-hidden="true" focusable="false" {...props} />;
}
