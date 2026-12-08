export {
  getDisplayLocale,
  getNumberLocale,
  displayLocale,
} from "../../../lib/locale";

import { getNumberLocale } from "../../../lib/locale";

/** Evaluated on module load; the app remounts when language changes. */
export const numberLocale = getNumberLocale();
