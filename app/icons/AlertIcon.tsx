import { CircleAlert } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function AlertIcon(props: CheapGPTIconProps) {
  return <CircleAlert aria-hidden="true" focusable="false" {...props} />;
}
