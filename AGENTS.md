# Snowfall public repository guide

This is the public product repository for Snowfall (雪落), a downstream edition of Frostline. It must stay buildable from this checkout alone, without any private documentation repository.

## Boundaries

- Product code, public tests, public user documentation and locale resources belong here. Public user documentation lives in `README.md`, `README.zh-CN.md`, `README.zh-TW.md` and the `docs/PRODUCT.*.md` and `docs/USER_GUIDE.*.md` files.
- Internal architecture decisions, plans, research, prompts, internal test logs, upstream sync records and private data belong outside this repository. Never copy, link to or depend on them from product code, build scripts or workflows.
- Never commit real `.env` files, API keys, tokens, passwords, certificates or private keys. A secret that was ever public must be rotated; deleting the current file is not enough.
- Do not add Git submodules, build-time downloads or runtime dependencies on a private repository.
- Do not rewrite public Git history to hide a leak. Rotate the credential and report the incident.

## Frostline compatibility

- Keep the Frostline repository as the `upstream` remote (`https://github.com/Yvsleyen00941/Frostline.git`).
- The recorded upstream base is `upstreamBaseline` in [`scripts/snowfall/upstream-boundary.json`](scripts/snowfall/upstream-boundary.json). Update it only after an intentional upstream sync has been merged and verified.
- Keep the internal Snowfall identity stable: package name `snowfall`; productName `Snowfall`; appId and Windows AppUserModelId `com.shixiongzhidao.snowfall`; NSIS shortcut, installer/uninstaller and Apps & Features name `Snowfall`; Windows artifacts `Snowfall-Windows-x64-Setup-v${version}.exe` and `Snowfall-Windows-x64-Portable-v${version}.exe`. userData, login item, install directory, single-instance identity and update cache follow this identity. Do not read or migrate old Frostline user data, and never restore the old Frostline identity during an upstream sync.
- The Frostline repository, `about.origin` attribution, README provenance notes, package author/homepage/repository/copyright, and hidden upstream-internal strings (`.frostline-*` temp folder icon names, overlay title, dev log prefix and dev command filename) are not part of the identity switch.
- Snowfall-only files belong under Snowfall-owned locations: `src/snowfall/`, `scripts/snowfall/`, `tests/snowfall/`, `.github/workflows/`, `.githooks/`, `.gitattributes`, and this file.
- Do not modify the snow engine, renderer, window detection, folder icon service or other upstream core files. When a seam in an upstream UI file is unavoidable, keep the diff minimal, mark it clearly and add the path to the allowlist.
- The Christmas-mode overlay seam is limited to [`src/overlay/app.js`](src/overlay/app.js) and [`src/preload/overlay.js`](src/preload/overlay.js). Every festive hook there carries an explicit `snowfall:` marker and only forwards init/layout/step/render/commands; all festive logic stays in `src/snowfall/festive/`. `src/overlay/engine/` and `src/overlay/index.html` stay protected.
- Every modified upstream file must be listed in [`scripts/snowfall/upstream-boundary.json`](scripts/snowfall/upstream-boundary.json) and recorded in the private upstream patch log before release. A change outside the allowlist or a deletion of an upstream file fails `npm run check:upstream`.
- Snowfall's existing user configuration must be preserved within its own identity. Add new preferences in a separate file or in a backward-compatible way; never read or migrate Frostline user data.
- Do not bulk-reformat or move upstream files. Prefer merge commits over rebasing shared history.

## Localization

- The only translation entry point is `src/snowfall/i18n`. UI code must not read locale JSON directly.
- User-visible text goes through `t('semantic.key')` or `data-i18n` / `data-i18n-title` / `data-i18n-placeholder` / `data-i18n-aria-label` / `data-i18n-alt` attributes. Do not use English source text as the key.
- Every key must exist in every supported locale (`zh-CN`, `zh-TW`, `en-US`) with the same interpolation placeholders. Keep plural markers (`_one`, `_other`) paired.
- The only translated copy allowed to name Frostline is the dedicated `about.origin` upstream-attribution sentence. Every other user-facing value keeps Snowfall/雪落 as the display brand.
- The default locale follows the system language; a manual choice takes priority and is stored separately from snow settings. Switching must not require a restart.
- New UI text must be added to every supported locale and to the internal translation matrix before release.

## Christmas mode

- All festive code lives in `src/snowfall/festive/`; `src/overlay/engine/`, `src/native/` and `src/shared/defaults.js` stay read-only.
- Snowballs, snowmen, garlands and gifts read and return real snow only through the existing `Roof`/`Ledges` surface API (`heightAt`, `surfaceY`, `scoop`, `deposit`). Never rewrite upstream snow arrays and never invent a second snow source.
- Clearing snow or closing the mode discards snow mass; mass is returned to a drift only when a thrown object shatters on a real surface.
- `setIgnoreMouseEvents` is decided in the main process by the capture lease; renderers only report intent from a closed set of states and reason codes. Every lease has a hard timeout and is dropped on suspend, display change, renderer loss and mode/snow changes.
- The capture lease, the app-wide placement session and `snowfall-christmas.json` preferences are the only state shared between displays; each overlay owns its own scene and never persists scene objects.
- Mode is off by default, switched only by the user, and never enabled by date. There is one user-visible Christmas switch: no per-feature toggles, no "build a snowman" button and no separate "clear garlands" action.
- Garland colours are four presets plus one custom colour. A garland keeps the colours it was created with and never crosses displays.

## About and support

- About links use the fixed key allowlist in `src/snowfall/about/links.js`; the renderer never passes a URL to the main process.
- About QR images load from the public BrandAssets repository and stay out of the public source tree and installer. Do not add local copies of those images.
- The payment QR block stays collapsed by default; the WeChat Official Account banner is shown when the About tab is opened.

## Software updates

- In-app updates are Windows x64 installed-build features (NSIS). Portable builds only open the releases page, and macOS does not show an update entry.
- The only canonical update source is GitHub Releases of `ShiXiongZhiDao/Snowfall`, stable releases only. Automatic download and install must use only that source. Gitee is allowed solely as a fallback version-discovery source: when the GitHub check fails, read the signed version marker at `https://gitee.com/ShiXiongZhiDao/snowfall/raw/update-feed/latest.yml`, show the version and installer checksum information, and open the fixed Gitee repository README for manual download. Do not add a Gitee installer feed, parse README links, or use Gitee for automatic download/install.
- The `update-feed` branch is published by the release workflow from the signed `latest.yml` and mirrors to Gitee. Never point the client at an unsigned marker. The Gitee README is edited on GitHub and mirrored; the app must only open that fixed page.
- Keep electron-updater's `autoDownload=false`, `autoInstallEvent='manual'`, `allowPrerelease=false`, `allowDowngrade=false` and `crossOriginHeaders=()=>[]`. Downloads and installs require explicit user actions; never add automatic download or install on quit.
- Update manifests are Ed25519-signed by electron-builder v27. Do not disable manifest signing or bypass verification. There is no Authenticode certificate; never claim otherwise.
- The update signing key is provided only through the restricted `release` GitHub Environment secret. Never commit, print, log or use it in ordinary CI.
- Release tags are stable `vX.Y.Z`, must match the `package.json` version and point to a commit on `main`. The release workflow creates a draft, runs `npx electron-builder verify dist`, then publishes. Do not publish from a local build.
- Builds and CI require Node.js 22.12 or later.
- Keep the application file globs under `win.fileOptions.files` and `mac.fileOptions.files` (with their platform exclusions); electron-builder 27.0.0-alpha.17 can otherwise include the whole checkout in `app.asar`. Re-check the packaged archive contents after changing packaging configuration.

## Verification

```bash
npm run guard:install
npm run check:snowfall
npm test
```

Run `npm run check:boundary:history` before a release or after any history-affecting operation. CI runs the same checks and scans the full public history. Do not bypass or weaken a check to make a change pass; fix the boundary or the translation instead.

## Release workflow (maintainer decision, 2026-12-17 — keep as-is)

- This is a small personal project. Do not reintroduce PR-only rules, required status-check gates on `main`, or manual Environment approval gates.
- `main` allows direct pushes (only force-push and deletion are blocked). Push commits/merges to `main` directly; no PR and no waiting for `build` / `checks` are needed.
- The `release` GitHub Environment has no required reviewer. Pushing a stable `vX.Y.Z` tag on pushed `main` triggers the release workflow, which runs the checks, tests, build, `electron-builder verify`, publish, and `update-feed` update automatically. Do not wait for or ask for a deployment approval.
- Standard release: run local checks, commit to `main`, push `main`, create an annotated tag matching `package.json` on that pushed `main` commit, push the tag, then wait for the workflow to finish.

Manual Windows checks (fresh Snowfall identity, installer, update check/download/install flow, DPI, multi-monitor, tray, dialogs and language switch) remain required before a release is tagged. Use a prior Snowfall NSIS build or a test feed for the update path; do not use or migrate old Frostline userData.
