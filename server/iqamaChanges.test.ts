import { strict as assert } from "node:assert";
import { test } from "node:test";
import { chicagoDate, findIqamaChanges, type IqamaDay } from "./iqamaChanges";

const day = (date: string, overrides = {}): IqamaDay => ({
  date, fajr: "6:45AM", zuhr: "2:00PM", asr: "5:45PM", isha: "8:30PM", ...overrides,
});

test("tomorrow's DST changes use mosque clock times", () => {
  const result = findIqamaChanges([
    day("Saturday, Oct 31, 2026"),
    day("Sunday, Nov 1, 2026", { fajr: "6:00AM", asr: "4:45PM", isha: "7:30PM" }),
  ], "2026-10-31");
  assert.equal(result[0].daysUntil, 1);
  assert.equal(result[0].date, "2026-11-01");
  assert.deepEqual(result[0].prayers.map(p => p.name), ["Fajr", "Asr", "Isha"]);
  assert.equal(result[0].prayers[0].to, "6:00 AM");
});

test("normalization, unchanged schedules and sunset drift do not alert", () => {
  assert.deepEqual(findIqamaChanges([
    day("2026-10-31", { maghrib: "6:48PM" }),
    day("2026-11-01", { fajr: "06:45 am", maghrib: "5:47PM" }),
  ], "2026-10-31"), []);
});

test("later and multiple transitions are dated and compare adjacent days", () => {
  const changes = findIqamaChanges([
    day("2026-10-31"), day("2026-11-01"),
    day("2026-11-02", { zuhr: "1:30PM" }),
    day("2026-11-03", { zuhr: "1:00PM" }),
  ], "2026-10-31");
  assert.deepEqual(changes.map(c => c.daysUntil), [2, 3]);
  assert.equal(changes[1].prayers[0].from, "1:30 PM");
});

test("missing dates or times are not invented; past changes disappear", () => {
  assert.deepEqual(findIqamaChanges([day("2026-10-31"), day("2026-11-02", { fajr: "5:00AM" })], "2026-10-31"), []);
  assert.deepEqual(findIqamaChanges([day("2026-10-31"), day("2026-11-01", { fajr: "5:00AM" })], "2026-11-01"), []);
  assert.deepEqual(findIqamaChanges([day("2026-10-31"), day("2026-11-01", { fajr: undefined })], "2026-10-31"), []);
});

test("Chicago date handles midnight, DST and year rollover", () => {
  assert.equal(chicagoDate(new Date("2026-11-01T04:59:00Z")), "2026-10-31");
  assert.equal(chicagoDate(new Date("2026-11-01T06:01:00Z")), "2026-11-01");
  assert.equal(findIqamaChanges([day("2026-12-31"), day("2027-01-01", { isha: "9:00PM" })], "2026-12-31")[0].date, "2027-01-01");
});
