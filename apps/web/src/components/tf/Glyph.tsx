type GlyphProps = {
  label: string;
  color: string;
  size?: number;
  radius?: number;
};

/** Project glyph — rounded swatch + initial (§3). */
export function Glyph({ label, color, size = 36, radius }: GlyphProps) {
  const letter = label.trim().charAt(0).toUpperCase() || "?";
  const r = radius ?? Math.round(size * 0.3);
  return (
    <span
      className="glyph"
      style={{
        width: size,
        height: size,
        borderRadius: r,
        background: color,
        fontSize: size * 0.4,
      }}
      aria-hidden
    >
      {letter}
    </span>
  );
}
