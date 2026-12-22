type BrandLogoProps = {
  className?: string;
  mark?: boolean;
  decorative?: boolean;
  flush?: boolean;
  onDark?: boolean;
};

export default function BrandLogo({ className = "", mark = false, decorative = false, flush = false, onDark = false }: BrandLogoProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden bg-transparent align-middle ${mark ? "aspect-square" : flush ? "aspect-[626/196]" : "aspect-[660/224]"} ${className}`}>
      {/* Frame the original artwork without redrawing or altering its pixels. */}
      <img
        src="/agariss-bill-desk-logo.png"
        alt={decorative ? "" : "Agariss Bill Desk"}
        width={1024}
        height={1024}
        draggable={false}
        className={`pointer-events-none absolute left-1/2 top-1/2 block h-auto max-w-none select-none ${onDark ? "[filter:invert(1)_hue-rotate(180deg)_brightness(1.5)]" : ""}`}
        style={mark
          ? { width: `${1024 / 216 * 100}%`, transform: "translate(-29.3%, -50%)" }
          : flush
            ? { width: `${1024 / 626 * 100}%`, transform: "translate(-50%, -50%)" }
            : { width: `${1024 / 660 * 100}%`, transform: "translate(-50%, -50%)" }}
      />
    </span>
  );
}
