# BobBadge Studio — deployment notes

This fork is the *working* Bluetooth implementation for the BG02 / LJ733_MB_V1.5
badge. It replaces an earlier app whose Bluetooth layer used the wrong GATT
service (`0000ae00`, which is JieLi OTA only) and an invented `AA 55` frame
format. The badge does not speak either of those.

## Real protocol (verified against hardware)

- GATT service `7E400001-B5A3-F393-E0A9-E50E24DCCA9D`
- Write `7E400002-...`, notify `7E400003-...`
- Frame: `CD | lenBE | 25 | 01 | moduleId | bodyLenBE | commandId | payload`
- Modules: `0x01` file transfer, `0x02` media, `0x03` system
- Chunk size 200 bytes. Start ACK status `1000`, then `1000+n`, finish `2`.
- BG02 screen is fixed **240x240**.

Full detail: `docs/protocol/`.

## Features added on top of upstream

- `css/cute-theme.css` — BobBadge Studio visual theme (indigo/pink/violet)
- `js/kidsafe-v5.js` — kid-safe mode + badge nicknames
  - Advanced tab hidden behind a PIN (default `1586`)
  - Geometry / role / project-import controls hidden unless unlocked
  - BG02 media diagnostics gated (these commands can drop the GATT link)
  - Non-blocking modal instead of `window.prompt()` (which froze Chrome)
  - Per-badge nicknames stored in localStorage keyed by Bluetooth device id
- `index.html` — BobBadge Studio branding, versioned asset URLs

## Production hosting (NOT Coolify)

The live site https://badgestudio.120384.xyz/ is served by a standalone nginx
container on the Oracle box, not by Coolify:

- Container: `badge-live` (nginx:alpine)
- Files: `/opt/badge-live` (bind-mounted read-only)
- Compose: `/opt/badge-live/compose.yml`
- Network: `coolify` (external), routed by Traefik

The old Coolify application for this domain is **stopped**. Do not deploy it —
it will claim the Traefik router and serve stale content.

## Building

Upstream uses Bun. This deployment was built with esbuild instead, because the
app is plain ES modules and Bun was not available:

```sh
cd src
npm install          # fflate needed by editor-project.js / ota-catalog.js
npx esbuild js/app.js --bundle --format=esm --minify --outfile=dist/js/app.js
cp index.html dist/
cp -r css dist/
cp js/kidsafe-v5.js dist/js/
```

Bundling is **required** — serving raw `js/app.js` fails with
`Failed to resolve module specifier "fflate"` because browsers cannot resolve
bare module names.

## Caching gotcha

Cloudflare caches `/js/*` for 4 hours. After a deploy, bump the filename
(`kidsafe-v5.js` -> `kidsafe-v6.js`) or the asset query string in `index.html`.
Purging the whole zone is unnecessary and affects other sites on the domain.
