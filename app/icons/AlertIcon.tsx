import { CircleAlert } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function AlertIcon(props: CheapLCLIconProps) {
  return <CircleAlert aria-hidden="true" focusable="false" {...props} />;
}
