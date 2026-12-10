import assert from "node:assert/strict";
import { clientIpFrom } from "./client-ip";

const cases: Array<[Record<string, string>, string | null]> = [
  [{ "x-real-ip": "203.0.113.5", "x-forwarded-for": "198.51.100.1" }, "203.0.113.5"],
  [{ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }, "198.51.100.1"],
  [{ "x-forwarded-for": " 198.51.100.2 " }, "198.51.100.2"],
  [{ "x-real-ip": " ", "x-forwarded-for": "198.51.100.3" }, "198.51.100.3"],
  [{}, null],
];

for (const [headers, expected] of cases) {
  assert.equal(clientIpFrom(new Headers(headers)), expected, JSON.stringify(headers));
}
console.log(`clientIpFrom: ${cases.length} cases ok`);
