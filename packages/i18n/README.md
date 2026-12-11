# @doc-era/i18n

Locales, message catalogs (`messages/<locale>/<namespace>.json`, pt-BR is the
source of truth) and formatting helpers shared by api, web and portal.
`pnpm --filter @doc-era/i18n check` enforces key parity, matching ICU
arguments and that every key is used in full somewhere in the apps.

## Rule: notification keys are append-only

Notifications store `messageKey` + `messageParams` and are re-rendered from the
catalog in the viewer's language, possibly years later. **Never change the ICU
arguments of an existing `notifications.*` key** (rename, remove or add one):
old rows keep the params they were created with, and a message that needs an
argument they lack cannot be formatted (the web then falls back to the stored
title/description). To change what a notification says with different
arguments, add a new key and have the API use it for new notifications; keep
the old key while rows may still reference it. Rewording the text with the
same arguments is fine.
