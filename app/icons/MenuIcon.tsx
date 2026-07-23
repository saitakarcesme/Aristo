import { Menu } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function MenuIcon(props: AristoIconProps) {
  return <Menu aria-hidden="true" focusable="false" {...props} />;
}
