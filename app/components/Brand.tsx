type BrandProps = {
  onActivate: () => void;
};

export function Brand({ onActivate }: BrandProps) {
  return (
    <button
      type="button"
      className="brand"
      onClick={onActivate}
      aria-label="CheapGPT home"
    >
      <span className="brand-name">CheapGPT</span>
    </button>
  );
}
