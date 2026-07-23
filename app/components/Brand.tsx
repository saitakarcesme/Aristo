type BrandProps = {
  collapsed?: boolean;
  onActivate: () => void;
};

export function Brand({ collapsed = false, onActivate }: BrandProps) {
  return (
    <button
      type="button"
      className="brand"
      onClick={onActivate}
      aria-label="Aristo home"
    >
      <span className="aristo-mark" aria-hidden="true">
        A
      </span>
      {!collapsed && <span className="brand-name">Aristo</span>}
    </button>
  );
}
