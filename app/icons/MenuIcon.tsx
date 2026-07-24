import { Menu } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function MenuIcon(props: CheapLCLIconProps) {
  return <Menu aria-hidden="true" focusable="false" {...props} />;
}
