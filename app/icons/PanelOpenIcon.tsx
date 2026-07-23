import { PanelLeftOpen } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function PanelOpenIcon(props: AristoIconProps) {
  return <PanelLeftOpen aria-hidden="true" focusable="false" {...props} />;
}
