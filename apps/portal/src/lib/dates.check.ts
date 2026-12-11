import assert from "node:assert/strict";
import { dayIn, daysBetween, dueArgs, dueDayOf, dueToday, formatDay, todayIn } from "./dates";

let count = 0;
function eq<T>(actual: T, expected: T, message: string) {
  assert.equal(actual, expected, message);
  count += 1;
}

// A date-only value never shifts a day, whatever the machine's time zone.
for (const tz of [undefined, "America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati", "UTC"]) {
  if (tz) process.env.TZ = tz;
  else delete process.env.TZ;
  eq(formatDay("2026-03-01", "pt-BR"), "01/03/2026", `pt-BR @ ${tz}`);
  eq(formatDay("2026-03-01", "en"), "03/01/2026", `en @ ${tz}`);
  eq(formatDay("2026-12-31", "en"), "12/31/2026", `en year end @ ${tz}`);
  eq(formatDay("2026-01-01", "pt-BR"), "01/01/2026", `pt-BR year start @ ${tz}`);
}

// `todayIn`/`dayIn` take any zone (used to display instants in the organization's zone).
const instant = new Date("2026-03-01T02:30:00Z");
eq(todayIn("America/Sao_Paulo", instant), "2026-02-28", "Sao Paulo is behind UTC");
eq(todayIn("America/Los_Angeles", instant), "2026-02-28", "Los Angeles is behind UTC");
eq(todayIn("Asia/Tokyo", instant), "2026-03-01", "Tokyo is ahead of UTC");
eq(todayIn("Asia/Tokyo", new Date("2026-03-01T20:00:00Z")), "2026-03-02", "Tokyo evening is the next day");
eq(todayIn(undefined, instant), "2026-02-28", "default zone is Sao Paulo");
eq(dayIn("2026-03-01T02:30:00Z", "America/Sao_Paulo"), "2026-02-28", "dayIn Sao Paulo");
eq(dayIn("2026-03-01T02:30:00Z", "Asia/Tokyo"), "2026-03-01", "dayIn Tokyo");
eq(dayIn("2026-03-01T16:30:00Z", "Asia/Tokyo"), "2026-03-02", "dayIn Tokyo next day");

// Due-day comparisons use the API's calendar (Sao Paulo), never the organization's zone.
eq(dueToday(instant), "2026-02-28", "dueToday is the Sao Paulo day");
eq(dueToday(instant), todayIn("America/Sao_Paulo", instant), "dueToday == Sao Paulo todayIn");
eq(dueToday(instant) === todayIn("Asia/Tokyo", instant), false, "dueToday ignores a Tokyo org zone");
eq(dueDayOf("2026-03-01T02:30:00Z"), "2026-02-28", "dueDayOf is the Sao Paulo day");
eq(daysBetween(dueToday(instant), "2026-03-01"), 1, "due tomorrow in Sao Paulo even if Tokyo says today");

eq(daysBetween("2026-03-01", "2026-03-04"), 3, "daysBetween forward");
eq(daysBetween("2026-03-01", "2026-02-27"), -2, "daysBetween backward");

assert.deepEqual(dueArgs(-3), { state: "overdue", n: 3 });
assert.deepEqual(dueArgs(0), { state: "today", n: 0 });
assert.deepEqual(dueArgs(1), { state: "tomorrow", n: 1 });
assert.deepEqual(dueArgs(5), { state: "later", n: 5 });
count += 4;

console.log(`dates: ${count} checks ok`);
