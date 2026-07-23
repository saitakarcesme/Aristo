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
      <span className="brand-name">
        <span className="brand-product">CheapGPT</span>{" "}
        <span className="brand-plan">Pro</span>
      </span>
    </button>
  );
}
