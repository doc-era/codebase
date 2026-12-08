import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { AUDIT_ROUTES, auditRouteKey } from './audit-routes';

const SRC = join(__dirname, '..', '..');

function controllerFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return controllerFiles(full);
    return entry.endsWith('.controller.ts') ? [full] : [];
  });
}

/** Every "METHOD /path" declared with Nest decorators in the source tree. */
function declaredRoutes() {
  const routes: { key: string; file: string }[] = [];
  for (const file of controllerFiles(SRC)) {
    const source = readFileSync(file, 'utf8');
    const base = /@Controller\(\s*'([^']*)'\s*,?\s*\)/.exec(source)?.[1] ?? '';
    const method = /@(Get|Post|Put|Patch|Delete)\(\s*(?:'([^']*)')?\s*\)/g;
    let match: RegExpExecArray | null;
    while ((match = method.exec(source))) {
      const path =
        '/' +
        [base, match[2] ?? '']
          .map((p) => p.replace(/^\/+|\/+$/g, ''))
          .filter(Boolean)
          .join('/');
      routes.push({
        key: auditRouteKey(match[1], path),
        file: relative(SRC, file),
      });
    }
  }
  return routes;
}

describe('AUDIT_ROUTES', () => {
  const routes = declaredRoutes();
  const keys = new Set(routes.map((r) => r.key));

  it('finds the controllers', () => {
    expect(routes.length).toBeGreaterThan(150);
  });

  it('covers every route that changes data', () => {
    const missing = routes
      .filter((r) => !r.key.startsWith('GET '))
      .filter((r) => !(r.key in AUDIT_ROUTES))
      .map((r) => `${r.key}  (${r.file})`);
    // Add each one to audit-routes.ts, as an entry or with skip('why').
    expect(missing).toEqual([]);
  });

  it('has no entries for routes that no longer exist', () => {
    const stale = Object.keys(AUDIT_ROUTES).filter((k) => !keys.has(k));
    expect(stale).toEqual([]);
  });

  it('gives every skip a reason', () => {
    const unexplained = Object.entries(AUDIT_ROUTES)
      .filter(([, e]) => 'skip' in e && e.skip.trim().length < 10)
      .map(([k]) => k);
    expect(unexplained).toEqual([]);
  });
});
