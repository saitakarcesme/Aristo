import { PanelLeftOpen } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function PanelOpenIcon(props: CheapGPTIconProps) {
  return <PanelLeftOpen aria-hidden="true" focusable="false" {...props} />;
}
