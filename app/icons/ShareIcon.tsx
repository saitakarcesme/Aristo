import { Share } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function ShareIcon(props: CheapLCLIconProps) {
  return <Share aria-hidden="true" focusable="false" {...props} />;
}
