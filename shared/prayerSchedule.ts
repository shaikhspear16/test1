export type PrayerTime = { name: string; adhan: string; iqamah?: string };
export type CachedSchedule = {
  days: Array<{ date: string; prayers: PrayerTime[] }>;
};
