import { Share2 } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function ShareIcon(props: CheapGPTIconProps) {
  return <Share2 aria-hidden="true" focusable="false" {...props} />;
}
