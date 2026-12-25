const DAY_MS = 24 * 60 * 60 * 1000;

// Customers are served across every German state and Austria. Without a
// jurisdiction on the invoice, use the union of their public holidays.
export function isNonWorkingDay(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6 || publicHolidays(date.slice(0, 4)).has(date);
}

function publicHolidays(yearText: string): Set<string> {
  const year = Number(yearText);
  const fixed = [
    [1, 1], // New Year's Day
    [1, 6], // Epiphany (some German states, Austria)
    [3, 8], // International Women's Day (Berlin, Mecklenburg-Vorpommern)
    [3, 19], // St. Joseph's Day (several Austrian states)
    [5, 1], // Labour Day
    [5, 4], // St. Florian's Day (Upper Austria)
    [8, 15], // Assumption Day (some German states, Austria)
    [9, 20], // World Children's Day (Thuringia)
    [9, 24], // St. Rupert's Day (Salzburg)
    [10, 3], // German Unity Day
    [10, 26], // Austrian National Day
    [11, 1], // All Saints' Day (some German states, Austria)
    [11, 15], // St. Leopold's Day (Lower Austria, Vienna)
    [12, 8], // Immaculate Conception (Austria)
    [12, 25], // Christmas Day
    [12, 26], // Boxing Day
  ];
  const holidays = new Set(fixed.map(([month, day]) => isoDate(year, month, day)));

  const easterSunday = easterDate(year);
  for (const offset of [-2, 1, 39, 50, 60]) {
    holidays.add(new Date(easterSunday.getTime() + offset * DAY_MS).toISOString().slice(0, 10));
  }

  // Reformation Day is observed in several German states.
  holidays.add(isoDate(year, 10, 31));
  // Day of Repentance and Prayer: Wednesday before November 23 (Saxony).
  const november22 = new Date(Date.UTC(year, 10, 22));
  const daysBackToWednesday = (november22.getUTCDay() + 4) % 7;
  holidays.add(new Date(november22.getTime() - daysBackToWednesday * DAY_MS).toISOString().slice(0, 10));
  return holidays;
}

function easterDate(year: number): Date {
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
  return new Date(Date.UTC(year, month - 1, day));
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
