# Snowfall public repository guide

This is the public product repository for Snowfall (雪落), a downstream edition of Frostline. It must stay buildable from this checkout alone, without any private documentation repository.

## Boundaries

- Product code, public tests, public user documentation and locale resources belong here.
- Internal architecture decisions, plans, research, prompts, internal test logs, upstream sync records and private data belong outside this repository. Never copy, link to or depend on them from product code, build scripts or workflows.
- Never commit real `.env` files, API keys, tokens, passwords, certificates or private keys. A secret that was ever public must be rotated; deleting the current file is not enough.
- Do not add Git submodules, build-time downloads or runtime dependencies on a private repository.
- Do not rewrite public Git history to hide a leak. Rotate the credential and report the incident.

## Frostline compatibility

- Keep the Frostline repository as the `upstream` remote (`https://github.com/Yvsleyen00941/Frostline.git`).
- The recorded upstream base is `upstreamBaseline` in [`scripts/snowfall/upstream-boundary.json`](scripts/snowfall/upstream-boundary.json). Update it only after an intentional upstream sync has been merged and verified.
- Keep the internal Electron identity stable: package name, productName, appId, Windows AppUserModelId, userData directory and login-item identity. User-facing names come from locale resources instead.
- Snowfall-only files belong under Snowfall-owned locations: `src/snowfall/`, `scripts/snowfall/`, `tests/snowfall/`, `.github/workflows/`, `.githooks/`, `.gitattributes`, and this file.
- Do not modify the snow engine, renderer, window detection, folder icon service or other upstream core files. When a seam in an upstream UI file is unavoidable, keep the diff minimal, mark it clearly and add the path to the allowlist.
- Every modified upstream file must be listed in [`scripts/snowfall/upstream-boundary.json`](scripts/snowfall/upstream-boundary.json) and recorded in the private upstream patch log before release. A change outside the allowlist or a deletion of an upstream file fails `npm run check:upstream`.
- Existing user configuration must be preserved. Add new preferences in a separate file or in a backward-compatible way; migrations must be additive.
- Do not bulk-reformat or move upstream files. Prefer merge commits over rebasing shared history.

## Localization

- The only translation entry point is `src/snowfall/i18n`. UI code must not read locale JSON directly.
- User-visible text goes through `t('semantic.key')` or `data-i18n` / `data-i18n-title` / `data-i18n-placeholder` / `data-i18n-aria-label` / `data-i18n-alt` attributes. Do not use English source text as the key.
- Every key must exist in every supported locale (`zh-CN`, `zh-TW`, `en-US`) with the same interpolation placeholders. Keep plural markers (`_one`, `_other`) paired.
- The only translated copy allowed to name Frostline is the dedicated `about.origin` upstream-attribution sentence. Every other user-facing value keeps Snowfall/雪落 as the display brand.
- The default locale follows the system language; a manual choice takes priority and is stored separately from snow settings. Switching must not require a restart.
- New UI text must be added to every supported locale and to the internal translation matrix before release.

## About and support

- About links use the fixed key allowlist in `src/snowfall/about/links.js`; the renderer never passes a URL to the main process.
- About QR images load from the public BrandAssets repository and stay out of the public source tree and installer. Do not add local copies of those images.
- The payment QR block stays collapsed by default; the WeChat Official Account banner is shown when the About tab is opened.

## Verification

```bash
npm run guard:install
npm run check:snowfall
npm test
```

Run `npm run check:boundary:history` before a release or after any history-affecting operation. CI runs the same checks and scans the full public history. Do not bypass or weaken a check to make a change pass; fix the boundary or the translation instead.

Manual Windows checks (installer, DPI, multi-monitor, tray, dialogs, language switch and upgrade from an existing Frostline configuration) remain required before a release is tagged.
