import type { CachedSchedule } from "../shared/prayerSchedule";
import { chicagoDate, findIqamaChanges, type IqamaDay } from "./iqamaChanges";
import { calendarDay, MasjidalError } from "./masjidal";

export type CacheRow = {
  schedule: CachedSchedule | null;
  refreshDate: string | null;
  fetchedAt: Date | null;
  retryAfter: Date | null;
};
export interface ScheduleRepository {
  read(): Promise<CacheRow | undefined>;
  saveSuccess(row: CacheRow): Promise<void>;
  saveFailure(retryAfter: Date): Promise<void>;
}
export class ScheduleUnavailable extends Error {}

export function createPrayerScheduleService(options: {
  repository: ScheduleRepository;
  fetchSchedule: (today: string) => Promise<CachedSchedule>;
  now?: () => Date;
  reportError?: (message: string) => void;
}) {
  const now = options.now ?? (() => new Date());
  let inFlight: Promise<CacheRow | undefined> | undefined;
  async function load() {
    const row = await options.repository.read();
    const today = chicagoDate(now());
    if (row?.refreshDate === today || (row?.retryAfter && row.retryAfter > now())) return row;
    try {
      const schedule = await options.fetchSchedule(today);
      const fetchedAt = now();
      const fresh = { schedule, refreshDate: today, fetchedAt, retryAfter: null };
      await options.repository.saveSuccess(fresh);
      return fresh;
    } catch (error) {
      // Never log raw fetch errors, response bodies, headers or credentials.
      const message = error instanceof MasjidalError ? error.message : "Prayer schedule refresh or persistence failed";
      (options.reportError ?? console.error)(`[PrayerTimes] ${message}`);
      const retryAfter = new Date(Math.max(now().getTime() + 15 * 60 * 1000,
        error instanceof MasjidalError ? error.retryAt ?? 0 : 0));
      await options.repository.saveFailure(retryAfter);
      return row ? { ...row, retryAfter } : undefined;
    }
  }
  async function current() {
    if (!inFlight) inFlight = load().finally(() => { inFlight = undefined; });
    const row = await inFlight;
    // A fetch from the previous Chicago date is never a display fallback.
    const today = chicagoDate(now());
    if (row?.refreshDate !== today) throw new ScheduleUnavailable("Today's prayer schedule is unavailable");
    const day = row?.schedule?.days.find(day => day.date === today);
    if (!day) throw new ScheduleUnavailable("Today's prayer schedule is unavailable");
    return { row, day, today, fetchedAt: row.fetchedAt };
  }
  return {
    async prayerTimes() {
      const result = await current();
      return { body: result.day.prayers, fetchedAt: result.fetchedAt, date: result.today };
    },
    async prayerTimeChanges() {
      const result = await current();
      const schedule: IqamaDay[] = [];
      for (let offset = 0; offset <= 6; offset++) {
        const date = calendarDay(result.today, offset);
        const day = result.row.schedule!.days.find(day => day.date === date);
        if (!day) throw new ScheduleUnavailable("Full prayer change comparison range is unavailable");
        const times: IqamaDay = { date };
        for (const [name, field] of [["Fajr", "fajr"], ["Dhuhr", "zuhr"], ["Asr", "asr"], ["Isha", "isha"]] as const) {
          const value = day.prayers.find(prayer => prayer.name === name)?.iqamah;
          if (!value) throw new ScheduleUnavailable("Prayer change comparison times are unavailable");
          times[field] = value;
        }
        schedule.push(times);
      }
      return {
        body: { changes: findIqamaChanges(schedule, result.today) },
        fetchedAt: result.fetchedAt, date: result.today,
      };
    },
  };
}
