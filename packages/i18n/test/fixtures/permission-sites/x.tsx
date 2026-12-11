class C {
  @RequireOrgPermission('settings.archive', 'settings.edit')
  run() {}
}
const items = [{ label: 'x', permission: "portal.access" }];
const ok = hasPermission('settings.edit');
const el = <Guard permission="settings.view">x</Guard>;
const base = 'portal.docera.com.br';
const local = 'portal.localhost';
