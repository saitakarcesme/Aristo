import { Ellipsis } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function MoreIcon(props: CheapLCLIconProps) {
  return <Ellipsis aria-hidden="true" focusable="false" {...props} />;
}
