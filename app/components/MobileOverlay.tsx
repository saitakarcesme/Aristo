type MobileOverlayProps = {
  open: boolean;
  onClick: () => void;
};

export function MobileOverlay({ open, onClick }: MobileOverlayProps) {
  if (!open) return null;
  return (
    <button
      type="button"
      className="mobile-overlay"
      aria-label="Close sidebar"
      onClick={onClick}
    />
  );
}
