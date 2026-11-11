import { z } from "zod";
import { dateKey } from "./iqamaChanges";
import type { CachedSchedule, PrayerTime } from "../shared/prayerSchedule";

export class MasjidalError extends Error {
  constructor(message: string, public retryAt?: number) { super(message); }
}

export function calendarDay(date: string, offset: number) {
  return new Date(Date.parse(`${date}T12:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
}

const clockTime = z.string().transform((value, ctx) => {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match || +match[1] < 1 || +match[1] > 12 || +match[2] > 59) {
    ctx.addIssue({ code: "custom", message: "Invalid prayer clock time" });
    return z.NEVER;
  }
  return `${+match[1]}:${match[2]} ${match[3].toUpperCase()}`;
});
const dailyTimes = z.object({
  fajr: clockTime, zuhr: clockTime, asr: clockTime, maghrib: clockTime, isha: clockTime,
});
const fridayTime = clockTime.or(z.literal("N/A")).optional();
const timing = z.object({
  salah: dailyTimes.extend({ sunrise: clockTime }),
  iqamah: dailyTimes.extend({
    jummah1: fridayTime, jummah2: fridayTime, jummah3: fridayTime,
  }),
});

function fridayIqamah(adhan: string): string {
  const [clock, period] = adhan.split(" ");
  const [hour, minute] = clock.split(":").map(Number);
  const total = (hour % 12 + (period === "PM" ? 12 : 0)) * 60 + minute + 30;
  const nextHour = Math.floor(total / 60) % 24;
  return `${nextHour % 12 || 12}:${String(total % 60).padStart(2, "0")} ${nextHour >= 12 ? "PM" : "AM"}`;
}

// Verified against the authorized Timings API, not the legacy range envelope.
export function normalizeMasjidal(json: unknown, today: string): CachedSchedule {
  const envelope = z.object({
    data: z.object({ timezone: z.literal("America/Chicago"), timings: z.array(z.unknown()) }),
  }).safeParse(json);
  if (!envelope.success) throw new MasjidalError("Masjidal returned an invalid timings envelope");
  const seen = new Set<string>();
  const days: CachedSchedule["days"] = [];
  for (const raw of envelope.data.data.timings) {
    const dated = z.object({ date: z.string() }).safeParse(raw);
    if (!dated.success) throw new MasjidalError("Masjidal returned an invalid schedule date");
    let date: string;
    try { date = dateKey(dated.data.date); }
    catch { throw new MasjidalError("Masjidal returned an invalid schedule date"); }
    if (seen.has(date)) throw new MasjidalError("Masjidal returned duplicate schedule dates");
    seen.add(date);
    const parsed = timing.safeParse(raw);
    if (!parsed.success) {
      if (date === today) throw new MasjidalError("Masjidal returned invalid prayer times for today");
      // Retain valid future days, but missing coverage must never imply no changes.
      console.warn("[PrayerTimes] Ignored a day with invalid prayer times");
      continue;
    }
    if (date < today || date > calendarDay(today, 6)) continue;
    const { salah, iqamah } = parsed.data;
    const prayers: PrayerTime[] = ([
      ["fajr", "Fajr"], ["sunrise", "Sunrise"], ["zuhr", "Dhuhr"],
      ["asr", "Asr"], ["maghrib", "Maghrib"], ["isha", "Isha"],
    ] as const).map(([field, name]) => ({
      name, adhan: salah[field],
      ...(field !== "sunrise" ? { iqamah: iqamah[field] } : {}),
    }));
    // GIC confirms these Friday fields are adhan times; iqamah is 30 minutes later.
    const fridayTimes = [iqamah.jummah1, iqamah.jummah2, iqamah.jummah3];
    for (let index = 0; index < fridayTimes.length; index++) {
      const value = fridayTimes[index];
      if (value === undefined || value === "N/A") continue;
      prayers.push({ name: `Jumu'ah ${index + 1}`, adhan: value, iqamah: fridayIqamah(value) });
    }
    days.push({ date, prayers });
  }
  if (!days.some(day => day.date === today)) throw new MasjidalError("Masjidal schedule does not include today");
  return { days: days.sort((a, b) => a.date.localeCompare(b.date)) };
}

export function retryAfterTime(value: string | null, now: number): number | undefined {
  if (!value) return undefined;
  const time = /^\d+$/.test(value.trim()) ? now + Number(value) * 1000 : Date.parse(value);
  return Number.isFinite(time) ? time : undefined;
}

export async function fetchMasjidal(today: string, options: {
  key?: string; fetcher?: typeof fetch; now?: () => number;
} = {}): Promise<CachedSchedule> {
  const key = options.key ?? process.env.MASJIDAL_SERVER_KEY;
  if (!key || !/^msj_sk_\S+$/.test(key)) {
    throw new MasjidalError("Set MASJIDAL_SERVER_KEY to an msj_sk_ server key in Replit Secrets (not a frontend key)");
  }
  const url = new URL("https://api.masjidal.com/timings");
  url.searchParams.set("start_date", today);
  url.searchParams.set("end_date", calendarDay(today, 6));
  let response: Response;
  try {
    response = await (options.fetcher ?? fetch)(url, {
      headers: { Accept: "application/vnd.masjidal.com.v1+json", "x-api-key": key },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
  } catch { throw new MasjidalError("Masjidal request failed or exceeded the 15-second timeout"); }
  const retryAt = retryAfterTime(response.headers.get("Retry-After"), (options.now ?? Date.now)());
  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? "Masjidal rejected MASJIDAL_SERVER_KEY; verify the msj_sk_ key and its mosque access in Replit Secrets"
      : `Masjidal timings request returned HTTP ${response.status}`;
    throw new MasjidalError(message, retryAt);
  }
  try { return normalizeMasjidal(await response.json(), today); }
  catch (error) {
    throw new MasjidalError(error instanceof MasjidalError ? error.message : "Masjidal returned invalid JSON", retryAt);
  }
}
