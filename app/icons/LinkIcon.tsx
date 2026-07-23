import { Link } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function LinkIcon(props: CheapGPTIconProps) {
  return <Link aria-hidden="true" focusable="false" {...props} />;
}
