import { eq } from "drizzle-orm";
import { db } from "./db";
import { prayerScheduleCache } from "../shared/schema";
import { createPrayerScheduleService } from "./prayerScheduleService";
import { fetchMasjidal } from "./masjidal";

const cacheKey = `gic:${process.env.NODE_ENV === "production" ? "production" : "development"}`;
const service = createPrayerScheduleService({
  repository: {
    async read() {
      const [row] = await db.select().from(prayerScheduleCache).where(eq(prayerScheduleCache.cacheKey, cacheKey));
      return row;
    },
    async saveSuccess(row) {
      await db.insert(prayerScheduleCache).values({ cacheKey, ...row })
        .onConflictDoUpdate({ target: prayerScheduleCache.cacheKey, set: row });
    },
    async saveFailure(retryAfter) {
      await db.insert(prayerScheduleCache).values({ cacheKey, retryAfter })
        .onConflictDoUpdate({ target: prayerScheduleCache.cacheKey, set: { retryAfter } });
    },
  },
  fetchSchedule: fetchMasjidal,
});

export const getPrayerTimes = service.prayerTimes;
export const getPrayerTimeChanges = service.prayerTimeChanges;
