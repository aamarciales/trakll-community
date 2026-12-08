type StatCardProps = {
  label: string;
  value: string;
  sub?: string;
  accent?: "amber" | "stop" | "mute";
};

export function StatCard({ label, value, sub, accent }: StatCardProps) {
  const color =
    accent === "amber"
      ? "var(--amber)"
      : accent === "stop"
        ? "var(--stop)"
        : accent === "mute"
          ? "var(--ink-3)"
          : "var(--ink)";

  return (
    <div className="card flex flex-1 flex-col justify-center px-[18px] py-4">
      <span className="eyebrow text-[10px]">{label}</span>
      <p className="fig mt-1.5 text-2xl font-extrabold" style={{ color }}>
        {value}
      </p>
      {sub ? (
        <p className="mt-0.5 text-[11.5px] text-[var(--ink-2)]">{sub}</p>
      ) : null}
    </div>
  );
}
