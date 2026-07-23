import { PanelLeftClose } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function PanelCloseIcon(props: AristoIconProps) {
  return <PanelLeftClose aria-hidden="true" focusable="false" {...props} />;
}
