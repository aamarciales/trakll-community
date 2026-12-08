type GoalRingProps = {
  value: number;
};

/** Meta del día ring — 74px, r=30, stroke 8 (Hoy.html). */
export function GoalRing({ value }: GoalRingProps) {
  const pct = Math.min(1, Math.max(0, value));
  const size = 74;
  const r = 30;
  const stroke = 8;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#E6E6E8"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">
        {Math.round(pct * 100)}%
      </span>
    </div>
  );
}
