import { Ellipsis } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function MoreIcon(props: CheapGPTIconProps) {
  return <Ellipsis aria-hidden="true" focusable="false" {...props} />;
}
