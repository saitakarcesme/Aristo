import { Link } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function LinkIcon(props: CheapLCLIconProps) {
  return <Link aria-hidden="true" focusable="false" {...props} />;
}
