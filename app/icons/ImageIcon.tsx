import { Image as ImageGlyph } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function ImageIcon(props: CheapGPTIconProps) {
  return <ImageGlyph aria-hidden="true" focusable="false" {...props} />;
}
