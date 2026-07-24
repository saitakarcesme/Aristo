import { Image as ImageGlyph } from "lucide-react";
import type { CheapLCLIconProps } from "./icon-types";

export function ImageIcon(props: CheapLCLIconProps) {
  return <ImageGlyph aria-hidden="true" focusable="false" {...props} />;
}
