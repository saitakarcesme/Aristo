import { PanelLeftClose } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function PanelCloseIcon(props: CheapGPTIconProps) {
  return <PanelLeftClose aria-hidden="true" focusable="false" {...props} />;
}
