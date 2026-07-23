import { Share } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function ShareIcon(props: CheapGPTIconProps) {
  return <Share aria-hidden="true" focusable="false" {...props} />;
}
