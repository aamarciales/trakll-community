export const PROJECT_COLOR_SWATCHES = [
  "#C96442",
  "#3D9A70",
  "#B07F2A",
  "#8B6DD0",
  "#4F7CC4",
  "#C25081",
] as const;

export function isPresetProjectColor(
  color: string,
  swatches: readonly string[] = PROJECT_COLOR_SWATCHES,
): boolean {
  return swatches.some((c) => c.toUpperCase() === color.toUpperCase());
}
