import { Menu } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function MenuIcon(props: CheapGPTIconProps) {
  return <Menu aria-hidden="true" focusable="false" {...props} />;
}
