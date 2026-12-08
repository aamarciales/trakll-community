const pad = (value: number) => String(value).padStart(2, "0");

export function toDateInput(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toTimeInput(ms: number): string {
  const date = new Date(ms);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function toLocalInput(ms: number): string {
  return `${toDateInput(ms)}T${toTimeInput(ms)}`;
}

/** Preserve subsecond precision and ambiguous DST instants when the field is unchanged. */
export function fromLocalInput(
  value: string,
  original?: number | null,
): number {
  if (original != null && value === toLocalInput(original)) return original;
  return new Date(value).getTime();
}
