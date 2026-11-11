export type IqamaDay = { date: string } & Partial<Record<"fajr" | "zuhr" | "asr" | "isha", string>>;

export function chicagoDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(now);
}

export function dateKey(date: string): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const english = date.match(/^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), ([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  const key = english
    ? `${english[3]}-${String(months.indexOf(english[1]) + 1).padStart(2, "0")}-${english[2].padStart(2, "0")}`
    : date;
  const parsed = new Date(`${key}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== key) {
    throw new Error("Invalid Masjidal schedule date");
  }
  return key;
}

function normalizedTime(raw?: string): string | null {
  const match = raw?.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match || +match[1] < 1 || +match[1] > 12 || +match[2] > 59) return null;
  return `${+match[1]}:${match[2]} ${match[3].toUpperCase()}`;
}

// Match the reference notice: Maghrib's sunset-based daily drift is not an alert.
export function findIqamaChanges(schedule: IqamaDay[], today = chicagoDate()) {
  const days = new Map(schedule.map(day => [dateKey(day.date), day]));
  const changes = [];
  for (let offset = 1; offset <= 6; offset++) {
    const key = (n: number) => new Date(Date.parse(`${today}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
    const previous = days.get(key(offset - 1));
    const upcoming = days.get(key(offset));
    if (!previous || !upcoming) continue;
    const prayers = ([
      ["fajr", "Fajr"], ["zuhr", "Dhuhr"], ["asr", "Asr"], ["isha", "Isha"],
    ] as const).flatMap(([field, name]) => {
      const from = normalizedTime(previous[field]);
      const to = normalizedTime(upcoming[field]);
      return from && to && from !== to ? [{ name, from, to }] : [];
    });
    if (prayers.length) changes.push({ date: key(offset), daysUntil: offset, prayers });
  }
  return changes;
}
