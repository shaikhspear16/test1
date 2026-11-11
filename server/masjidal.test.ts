import { strict as assert } from "node:assert";
import { test } from "node:test";
import { fetchMasjidal, normalizeMasjidal } from "./masjidal";

function apiDay(date = "Tuesday, Nov 10, 2026") {
  return {
    date,
    salah: {
      fajr: "05:30am", sunrise: "6:52 AM", zuhr: "12:14 PM",
      asr: "3:59 PM", maghrib: "5:36 PM", isha: "6:54 PM",
    },
    iqamah: {
      fajr: "6:15 AM", zuhr: "2:00 PM", asr: "4:45 PM",
      maghrib: "5:41 PM", isha: "7:30 PM",
      jummah1: "1:00 PM", jummah2: "2:00 PM", jummah3: "N/A",
    },
  };
}
const envelope = (days: unknown[]) => ({ data: { timezone: "America/Chicago", timings: days } });
const normalize = (days: unknown[]) => normalizeMasjidal(envelope(days), "2026-11-10");

test("authenticated request maps daily and Friday times without hardcoded replacements", async () => {
  const result = await fetchMasjidal("2026-11-10", {
    key: "msj_sk_test",
    fetcher: async (input, options) => {
      assert.equal(String(input), "https://api.masjidal.com/timings?start_date=2026-11-10&end_date=2026-11-16");
      assert.deepEqual(options?.headers, {
        Accept: "application/vnd.masjidal.com.v1+json",
        "x-api-key": "msj_sk_test",
      });
      return Response.json(envelope([apiDay()]));
    },
  });

  assert.equal(result.days[0].date, "2026-11-10");
  assert.deepEqual(result.days[0].prayers[0], { name: "Fajr", adhan: "5:30 AM", iqamah: "6:15 AM" });
  assert.deepEqual(result.days[0].prayers.slice(6), [
    { name: "Jumu'ah 1", adhan: "1:00 PM", iqamah: "1:30 PM" },
    { name: "Jumu'ah 2", adhan: "2:00 PM", iqamah: "2:30 PM" },
  ]);
  const shiftedFriday = apiDay();
  shiftedFriday.iqamah.jummah1 = "11:45 AM";
  shiftedFriday.iqamah.jummah2 = "11:45 PM";
  assert.deepEqual(normalize([shiftedFriday]).days[0].prayers.slice(6), [
    { name: "Jumu'ah 1", adhan: "11:45 AM", iqamah: "12:15 PM" },
    { name: "Jumu'ah 2", adhan: "11:45 PM", iqamah: "12:15 AM" },
  ]);
  const withoutFriday = apiDay();
  withoutFriday.iqamah.jummah1 = "N/A";
  withoutFriday.iqamah.jummah2 = "N/A";
  assert.equal(normalize([withoutFriday]).days[0].prayers.length, 6);
});

test("invalid dates, duplicate days and bad times are rejected instead of invented", () => {
  assert.throws(() => normalize([apiDay(), apiDay("2026-11-10")]), /duplicate/);
  assert.throws(() => normalize([apiDay("2026-02-30")]), /date/);
  assert.throws(() => normalize([apiDay("2026-11-11")]), /today/);

  const badTime = apiDay();
  badTime.salah.fajr = "13:00 AM";
  assert.throws(() => normalize([badTime]), /invalid prayer times/);

  const badFriday = apiDay();
  badFriday.iqamah.jummah1 = "not a time";
  assert.throws(() => normalize([badFriday]), /invalid prayer times/);
});

test("bad credentials fail safely and provider retry-after is preserved", async () => {
  await assert.rejects(fetchMasjidal("2026-11-10", { key: "msj_pk_not_a_server_key" }), /msj_sk_/);
  await assert.rejects(fetchMasjidal("2026-11-10", {
    key: "msj_sk_test",
    now: () => Date.parse("2026-11-10T12:00:00Z"),
    fetcher: async () => new Response("private provider error body", {
      status: 403, headers: { "Retry-After": "3600" },
    }),
  }), (error: Error & { retryAt?: number }) => {
    assert.match(error.message, /verify the msj_sk_ key/);
    assert.ok(!error.message.includes("private provider error body"));
    assert.equal(error.retryAt, Date.parse("2026-11-10T13:00:00Z"));
    return true;
  });
});
