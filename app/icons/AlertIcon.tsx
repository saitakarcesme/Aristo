import { CircleAlert } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function AlertIcon(props: AristoIconProps) {
  return <CircleAlert aria-hidden="true" focusable="false" {...props} />;
}
