# Lectio Bible licensed reading integration (staging)

Base: `chaukemuzamani/lectio-bible`, main commit `654b42d1c8fbfad86b31645c7530c2134aab6657`.

This update contains only the changed/new files, not a replacement for the entire repository. Keep all existing data, icons and other resources. No API secret or licensed Scripture is included.

## Features
- ESV, NASB 1995, NASB 2020 and NKJV in existing Version, Compare and default-version menus.
- Existing chapter navigation, highlight references and local study tools retained. Licensed text is fetched only for displayed chapters, never bundled, indexed for word search or saved offline.
- Verse-reference comparison for local/online and online/online combinations. No guessed word associations. Only selected/mapped chapters are requested; verse-number differences and merged verses can leave unmatched rows.
- Provider attribution below the displayed passages and in About; API.Bible FUMS v3 reporting after successful display. API.Bible chapters fail closed if required reporting/token/attribution cannot be loaded.
- Service worker caches the reader script only, not the external licensed chapter responses.

## Deployment
1. Create a branch from the above base commit. Copy the contents of this archive into that branch, preserving the paths. Review the diff; do not delete existing data.
2. The Cloudflare gateway currently has credentials and edition IDs configured, and a rate-limit binding. It is intentionally disabled for licensed Scripture. Do not enable it until the frontend has passed the synthetic-browser tests and provider-specific contract checks. The ESV gateway should request HTML with explicit verse markers (and verify the API's actual response format); retain the plaintext fallback only if confirmed. Enforce the ESV permitted excerpt bounds server-side and ensure no-store response headers and the configured origin allowlist. The frontend cap is defense in depth, not an authorization control. Confirm approved translation rights, required copyright wording and API.Bible FUMS with the account/provider terms before launch.
3. Run synthetic browser tests in an environment with Chromium and Playwright installed:
   `node tools/test-online.cjs` (edit executablePath if needed). The suite intercepts every request and supplies fictional Scripture, never an actual provider passage.
4. Run `node tools/test-online-module.cjs` for parser/limits/request/FUMS dispatch unit tests. This passed in the development workspace. JavaScript syntax and integration idempotence also passed. End-to-end browser test was blocked because the Chromium executable was absent.
5. After review, merge/deploy the frontend and verify with the actual app as a human reader. Enable the Worker setting `ENABLE_LICENSED_TEXT=true` only when ready; test one online chapter in each version, compare an offline edition and two online editions, confirm notices and reporting, test offline behavior. Do not expose keys, real licensed passages or FUMS tokens in logs or AI tools.
6. Keep the current GitHub Pages deployment and existing caches for eligible content. The shell cache version is bumped to pick up the new script. If needed, roll back by disabling licensed text at Cloudflare and reverting the frontend commit.

The build script applies the integration to the generated page using `tools/online_reader.py` and `tools/online_render.js`. Its original artifact source directory and data files remain external to this patch package.
