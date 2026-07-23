import type { ButtonHTMLAttributes, ReactNode } from "react";

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  children: ReactNode;
  compact?: boolean;
};

export function IconButton({
  label,
  children,
  compact = false,
  className = "",
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      title={label}
      className={`icon-button${compact ? " icon-button-compact" : ""} ${className}`.trim()}
    >
      {children}
    </button>
  );
}
