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

// Whether the date is a public holiday for a customer in the given
// country. Customers live in every German state and in Austria and
// the customer record holds no state, so a day counts when it is a
// public holiday in at least one state of the customer's country:
// the only rule under which nobody is reminded on their own day
// off. Days that are off in a single town, like the Augsburger
// Friedensfest, do not count. A country the calendar does not know
// gets the union of both, the safest rule.
export function isPublicHoliday(date: string, country: string): boolean {
  const year = Number(date.slice(0, 4));
  const countries: ("DE" | "AT")[] = country === "DE" || country === "AT" ? [country] : ["DE", "AT"];
  return countries.some((c) => {
    const easter = easterSunday(year);
    return (
      easterDays[c].some((days) => addDays(easter, days) === date) ||
      fixedHolidays[c].has(date.slice(5)) ||
      (c === "DE" && repentanceDay(year) === date)
    );
  });
}

// Days after Easter Sunday that are a public holiday in at least
// one state of the country: Karfreitag (not a general holiday in
// Austria), Ostermontag, Christi Himmelfahrt, Pfingstmontag and
// Fronleichnam.
const easterDays = {
  DE: [-2, 1, 39, 50, 60],
  AT: [1, 39, 50, 60],
} as const;

// Buß- und Bettag, the Wednesday eleven days before the first
// Advent. A holiday only in Saxony, where Kontor sits, but a day
// off for every Saxon customer.
function repentanceDay(year: number): string {
  const december25 = new Date(`${year}-12-25T00:00:00Z`);
  const weekday = december25.getUTCDay() || 7;
  const result = new Date(december25);
  result.setUTCDate(25 - weekday - 32);
  return result.toISOString().slice(0, 10);
}

// Easter Sunday of the year, after Gauss, as YYYY-MM-DD.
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

// Fixed-date holidays that at least one state of the country keeps,
// as MM-DD. For Austria that is every holiday, since its states share
// one calendar; for Germany the nationwide days plus the state days:
// Heilige Drei Könige, Mariä Himmelfahrt, Reformationstag and
// Allerheiligen. The Internationaler Frauentag on 03-08 is a holiday
// only in Berlin and Mecklenburg-Vorpommern and is counted too.
const fixedHolidays = {
  DE: new Set([
    "01-01", // Neujahr
    "01-06", // Heilige Drei Könige
    "03-08", // Internationaler Frauentag
    "05-01", // Tag der Arbeit
    "08-15", // Mariä Himmelfahrt
    "10-03", // Tag der Deutschen Einheit
    "10-31", // Reformationstag
    "11-01", // Allerheiligen
    "12-25", // 1. Weihnachtstag
    "12-26", // 2. Weihnachtstag
  ]),
  AT: new Set([
    "01-01", // Neujahr
    "01-06", // Heilige Drei Könige
    "05-01", // Staatsfeiertag
    "08-15", // Mariä Himmelfahrt
    "10-26", // Nationalfeiertag
    "11-01", // Allerheiligen
    "12-08", // Mariä Empfängnis
    "12-25", // Weihnachten
    "12-26", // Stephanitag
  ]),
} as const;
