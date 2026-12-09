/**
 * While an organization is read-only (free trial over, subscription not
 * active) the API refuses every write except billing. These permissions keep
 * working; every other one is treated as missing, so the write actions gated
 * by it are hidden or disabled across the app.
 */
const READ_ACTIONS = new Set(["view", "read", "download", "export"]);

export function isAllowedWhenReadOnly(permission: string): boolean {
  const [resource, ...rest] = permission.split(".");
  const action = rest[rest.length - 1];
  return resource === "billing" || READ_ACTIONS.has(action ?? "");
}
