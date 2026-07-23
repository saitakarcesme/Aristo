import { Download } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function DownloadIcon(props: CheapGPTIconProps) {
  return <Download aria-hidden="true" focusable="false" {...props} />;
}
