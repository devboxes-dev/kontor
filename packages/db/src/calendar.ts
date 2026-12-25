const leipzig = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// The calendar date in Leipzig at the given instant, as YYYY-MM-DD.
export function leipzigDate(instant: Date): string {
  return leipzig.format(instant);
}

export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

// Reminder policy uses the union of public holidays across Germany and Austria.
export function isPublicHoliday(date: string): boolean {
  const [year, month, day] = date.split("-").map(Number);
  const fixed = new Set([
    `${year}-01-01`, `${year}-01-06`, `${year}-03-08`, `${year}-05-01`,
    `${year}-08-15`, `${year}-10-03`, `${year}-10-26`, `${year}-11-01`,
    `${year}-12-08`, `${year}-12-25`, `${year}-12-26`,
  ]);
  const easter = easterSunday(year);
  const movable = new Set([
    addDays(easter, -2), addDays(easter, 1), addDays(easter, 39),
    addDays(easter, 50), addDays(easter, 60),
  ]);
  const repentanceDay = saxonRepentanceDay(year);
  if (
    date === `${year}-03-08` // Berlin
    || date === `${year}-09-20` // Thuringia
    || date === `${year}-08-08` // Augsburg
    || date === `${year}-10-31` // Reformation Day in several states
    || date === repentanceDay // Saxony
  ) return true;
  if (fixed.has(date) || movable.has(date)) return true;
  return false;
}

function saxonRepentanceDay(year: number): string {
  const november23 = new Date(`${year}-11-23T00:00:00Z`);
  const daysUntilWednesday = (november23.getUTCDay() - 3 + 7) % 7;
  return addDays(`${year}-11-23`, -daysUntilWednesday);
}

function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
