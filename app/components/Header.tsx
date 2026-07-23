import type { RefObject } from "react";
import { MenuIcon } from "../icons";

type HeaderProps = {
  mobileMenuButtonRef: RefObject<HTMLButtonElement | null>;
  onOpenMobile: () => void;
};

export function Header({
  mobileMenuButtonRef,
  onOpenMobile,
}: HeaderProps) {
  return (
    <header className="app-header">
      <button
        ref={mobileMenuButtonRef}
        type="button"
        className="mobile-menu-button"
        aria-label="Open sidebar"
        onClick={onOpenMobile}
      >
        <MenuIcon size={22} strokeWidth={1.8} />
      </button>
      <span className="header-brand-mobile" aria-hidden="true">
        CheapGPT
      </span>
    </header>
  );
}
