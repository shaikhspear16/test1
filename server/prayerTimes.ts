import { chicagoDate, dateKey, findIqamaChanges, type IqamaDay } from "./iqamaChanges";

const MASJIDAL_API = "https://masjidal.com/api/v1/time/range?masjid_id=xwLVMDKJ";
const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour

interface PrayerTime {
  name: string;
  adhan: string;
  iqamah?: string;
}

interface CachedPrayerTimes {
  prayers: PrayerTime[];
  schedule: IqamaDay[];
  date: string;
  fetchedAt: number;
}

let cache: CachedPrayerTimes | null = null;

function formatTime(raw: string): string {
  return raw.replace(/(am|pm)$/i, (m) => ` ${m.toUpperCase()}`).replace(/\s+/g, ' ').trim();
}

async function fetchFromApi() {
  const today = chicagoDate();
  const end = new Date(Date.parse(`${today}T12:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10);
  const res = await fetch(`${MASJIDAL_API}&from_date=${today}&to_date=${end}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`MasjidAl API returned ${res.status}`);

  const json = await res.json();
  if (json.status !== "success" || !Array.isArray(json.data?.salah) || !Array.isArray(json.data?.iqamah)) {
    throw new Error("Masjidal returned an invalid schedule");
  }
  const schedule: IqamaDay[] = json.data.iqamah;
  const adhans = json.data.salah.find((day: { date: string }) => dateKey(day.date) === today);
  const iqamas = json.data.iqamah.find((day: { date: string }) => dateKey(day.date) === today);
  if (!adhans || !iqamas) throw new Error("Masjidal schedule does not include today");
  const prayers: PrayerTime[] = [
    { name: "Fajr", adhan: formatTime(adhans.fajr), iqamah: formatTime(iqamas.fajr) },
    { name: "Sunrise", adhan: formatTime(adhans.sunrise) },
    { name: "Dhuhr", adhan: formatTime(adhans.zuhr), iqamah: formatTime(iqamas.zuhr) },
    { name: "Asr", adhan: formatTime(adhans.asr), iqamah: formatTime(iqamas.asr) },
    { name: "Maghrib", adhan: formatTime(adhans.maghrib), iqamah: formatTime(iqamas.maghrib) },
    { name: "Isha", adhan: formatTime(adhans.isha), iqamah: formatTime(iqamas.isha) },
  ];

  // GIC's confirmed Friday schedule overrides Masjidal's Jumu'ah entries.
  prayers.push(
    { name: "Jumu'ah 1", adhan: "1:30 PM", iqamah: "2:00 PM" },
    { name: "Jumu'ah 2", adhan: "2:30 PM", iqamah: "3:00 PM" },
  );

  return { prayers, schedule, date: today };
}

export async function getPrayerTimes(): Promise<PrayerTime[]> {
  const now = Date.now();

  if (cache && cache.date === chicagoDate() && now - cache.fetchedAt < CACHE_DURATION_MS) {
    return cache.prayers;
  }

  try {
    const result = await fetchFromApi();
    cache = { ...result, fetchedAt: now };
    console.log(`[PrayerTimes] Fetched fresh prayer times at ${new Date().toISOString()}`);
    return result.prayers;
  } catch (error) {
    console.error("[PrayerTimes] Failed to fetch:", error);
    if (cache) {
      console.log("[PrayerTimes] Returning stale cache");
      return cache.prayers;
    }
    throw error;
  }
}

export async function getPrayerTimeChanges() {
  await getPrayerTimes();
  // Never show a previous day's change notice if the upstream refresh failed.
  if (!cache || cache.date !== chicagoDate()) throw new Error("Current prayer schedule unavailable");
  return { changes: findIqamaChanges(cache.schedule) };
}

export function startPrayerTimesRefresh() {
  getPrayerTimes().catch((err) => console.error("[PrayerTimes] Initial fetch failed:", err));

  setInterval(() => {
    getPrayerTimes().catch((err) => console.error("[PrayerTimes] Refresh failed:", err));
  }, CACHE_DURATION_MS);
}
