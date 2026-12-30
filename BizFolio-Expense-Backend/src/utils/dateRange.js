/**
 * Timezone-aware date helpers (default IST +05:30 = 330 minutes).
 * Ensures purchases recorded late at night or early morning land on the
 * workshop's local calendar day rather than drifting to the wrong UTC date.
 */

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a JS Date into "YYYY-MM-DD" in the configured business timezone.
 */
export function toBusinessDateKey(date, tzOffsetMinutes = 330) {
  const d = date instanceof Date ? date : new Date(date);
  const shifted = new Date(d.getTime() + tzOffsetMinutes * MS_PER_MINUTE);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Returns the business calendar year for a Date in the configured timezone.
 */
export function getBusinessYear(date = new Date(), tzOffsetMinutes = 330) {
  const d = date instanceof Date ? date : new Date(date);
  const shifted = new Date(d.getTime() + tzOffsetMinutes * MS_PER_MINUTE);
  return shifted.getUTCFullYear();
}

/**
 * Parses a "YYYY-MM-DD" string (or ISO timestamp) into start/end UTC Date
 * boundaries aligned to the business timezone.
 */
export function parseBoundaryDate(input, boundary = "start", tzOffsetMinutes = 330) {
  if (!input) return null;
  if (input instanceof Date) return input;

  const str = String(input).trim();
  const match = DATE_ONLY_REGEX.exec(str);
  if (match) {
    const [, y, m, d] = match;
    const utcMidnight = Date.UTC(Number(y), Number(m) - 1, Number(d));
    const localStartUtc = utcMidnight - tzOffsetMinutes * MS_PER_MINUTE;
    if (boundary === "end") {
      return new Date(localStartUtc + MS_PER_DAY - 1);
    }
    return new Date(localStartUtc);
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: ${input}`);
  }
  return parsed;
}

/**
 * Builds an inclusive [from, to] UTC range for MongoDB queries.
 */
export function buildDateRangeFilter(from, to, tzOffsetMinutes = 330) {
  const range = {};
  if (from) range.$gte = parseBoundaryDate(from, "start", tzOffsetMinutes);
  if (to) range.$lte = parseBoundaryDate(to, "end", tzOffsetMinutes);
  return Object.keys(range).length > 0 ? range : null;
}

/**
 * MongoDB `$dateToString` timezone offset string, e.g., 330 -> "+05:30".
 */
export function formatMongoTimezoneOffset(tzOffsetMinutes = 330) {
  const sign = tzOffsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(tzOffsetMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `${sign}${hh}:${mm}`;
}
