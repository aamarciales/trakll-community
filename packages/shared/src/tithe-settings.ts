/** Minimal tithe settings shape stored in finance settings JSON. */
export interface TitheConfigLike {
  enabled?: boolean;
  defaultTithe?: number;
  defaultOffering?: number;
  destination?: string;
  tithePercentByIncomeCategory?: Record<
    string | number,
    { tithe?: number; offering?: number }
  >;
}

/** Tithe tracking is opt-in; missing or false means disabled. */
export function isTitheFeatureEnabled(
  config: TitheConfigLike | null | undefined,
): boolean {
  return config?.enabled === true;
}
