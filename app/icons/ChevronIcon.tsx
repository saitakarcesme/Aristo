import type { CheapGPTIconProps } from "./icon-types";

export function ChevronIcon({
  size = 16,
  ...props
}: CheapGPTIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M12.134 5.944a.666.666 0 0 1 .922.922l-.085.105-4.5 4.5a.666.666 0 0 1-.942 0l-4.5-4.5-.085-.105a.666.666 0 0 1 .922-.922l.105.085L8 10.06l4.03-4.03z" />
    </svg>
  );
}
