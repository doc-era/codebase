import assert from "node:assert/strict";
import { slugFromHost } from "./slug-from-host";

const cases: Array<[string, string, string | null]> = [
  ["firma-a.portal.docera.com.br", "portal.docera.com.br", "firma-a"],
  ["firma-a.portal.docera.com.br:443", "portal.docera.com.br", "firma-a"],
  ["firma-a.localhost:3002", "localhost", "firma-a"],
  ["acme.portal.localhost:3002", "portal.localhost", "acme"],
  ["FIRMA-A.Portal.Docera.com.br", "portal.docera.com.br", "firma-a"],
  ["a.b.portal.docera.com.br", "portal.docera.com.br", null],
  ["portal.docera.com.br", "portal.docera.com.br", null],
  ["localhost:3002", "localhost", null],
  ["evil.com", "portal.docera.com.br", null],
  ["xportal.docera.com.br", "portal.docera.com.br", null],
  [".portal.docera.com.br", "portal.docera.com.br", null],
  ["", "localhost", null],
];

for (const [host, base, expected] of cases) {
  assert.equal(slugFromHost(host, base), expected, `${host} @ ${base}`);
}
console.log(`slugFromHost: ${cases.length} cases ok`);
