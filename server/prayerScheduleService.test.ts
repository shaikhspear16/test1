import { strict as assert } from "node:assert";
import { test } from "node:test";
import type { CachedSchedule } from "../shared/prayerSchedule";
import { calendarDay, MasjidalError } from "./masjidal";
import { createPrayerScheduleService, type CacheRow, type ScheduleRepository } from "./prayerScheduleService";

const TODAY = "2026-11-10";
const NOW = new Date("2026-11-10T18:00:00Z");
const schedule: CachedSchedule = {
  days: Array.from({ length: 7 }, (_, offset) => ({
    date: calendarDay(TODAY, offset),
    prayers: [
      { name: "Fajr", adhan: "5:30 AM", iqamah: offset < 2 ? "6:15 AM" : "6:00 AM" },
      { name: "Dhuhr", adhan: "12:14 PM", iqamah: "2:00 PM" },
      { name: "Asr", adhan: "3:59 PM", iqamah: "4:45 PM" },
      { name: "Isha", adhan: "6:54 PM", iqamah: "7:30 PM" },
    ],
  })),
};

// A tiny stand-in for the one persisted database row.
class MemoryRepository implements ScheduleRepository {
  constructor(public row?: CacheRow) {}
  async read() { return this.row; }
  async saveSuccess(row: CacheRow) { this.row = row; }
  async saveFailure(retryAfter: Date) {
    this.row = { schedule: null, refreshDate: null, fetchedAt: null, ...this.row, retryAfter };
  }
}

test("both endpoints share one refresh and a new service reuses today's saved schedule", async () => {
  const repository = new MemoryRepository();
  let requests = 0;
  const options = {
    repository,
    now: () => NOW,
    fetchSchedule: async () => { requests++; return schedule; },
  };
  const service = createPrayerScheduleService(options);
  const [times, notice] = await Promise.all([service.prayerTimes(), service.prayerTimeChanges()]);

  assert.deepEqual(times.body, schedule.days[0].prayers);
  assert.deepEqual(notice.body.changes, [{
    date: "2026-11-12", daysUntil: 2,
    prayers: [{ name: "Fajr", from: "6:15 AM", to: "6:00 AM" }],
  }]);
  await createPrayerScheduleService(options).prayerTimes();
  assert.equal(requests, 1);
  assert.equal(repository.row?.refreshDate, TODAY);
});

test("after Chicago midnight, failed refresh rejects yesterday's response and honors persisted cooldown", async () => {
  const repository = new MemoryRepository({
    schedule, refreshDate: TODAY, fetchedAt: NOW, retryAfter: null,
  });
  let now = new Date("2026-11-11T05:59:59Z"); // Still November 10 in Chicago.
  let requests = 0;
  let failing = true;
  const retryAt = new Date("2026-11-11T07:00:00Z");
  const options = {
    repository,
    now: () => now,
    reportError: () => {},
    fetchSchedule: async () => {
      requests++;
      if (failing) throw new MasjidalError("Rate limited", retryAt.getTime());
      return { days: schedule.days.slice(1) };
    },
  };
  const service = createPrayerScheduleService(options);
  await service.prayerTimes();
  now = new Date("2026-11-11T06:00:00Z");

  // Even though yesterday's response includes November 11, neither endpoint may serve it.
  await assert.rejects(service.prayerTimes(), /unavailable/);
  await assert.rejects(createPrayerScheduleService(options).prayerTimeChanges(), /unavailable/);
  assert.equal(requests, 1);
  assert.equal(repository.row?.schedule, schedule);
  assert.equal(repository.row?.refreshDate, TODAY);
  assert.deepEqual(repository.row?.retryAfter, retryAt);

  now = retryAt;
  failing = false;
  const recovered = await service.prayerTimes();
  assert.equal(recovered.date, "2026-11-11");
  assert.equal(requests, 2);
  assert.equal(repository.row?.retryAfter, null);
});

test("an initial failure without data persists a fifteen-minute cooldown", async () => {
  const repository = new MemoryRepository();
  const service = createPrayerScheduleService({
    repository,
    now: () => NOW,
    reportError: () => {},
    fetchSchedule: async () => { throw new Error("Offline"); },
  });

  await assert.rejects(service.prayerTimes(), /unavailable/);
  assert.equal(repository.row?.schedule, null);
  assert.equal(repository.row?.retryAfter?.toISOString(), "2026-11-10T18:15:00.000Z");
});

test("partial future coverage can serve today's table but cannot claim no upcoming changes", async () => {
  const repository = new MemoryRepository({
    schedule: { days: [schedule.days[0]] },
    refreshDate: TODAY, fetchedAt: NOW, retryAfter: null,
  });
  const service = createPrayerScheduleService({
    repository,
    now: () => NOW,
    fetchSchedule: async () => { throw new Error("Today's saved data should be reused"); },
  });

  assert.deepEqual((await service.prayerTimes()).body, schedule.days[0].prayers);
  await assert.rejects(service.prayerTimeChanges(), /comparison range/);
});
