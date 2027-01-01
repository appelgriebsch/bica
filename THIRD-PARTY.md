# Third-party bill of materials

Review of the stack at `6e2240d74e048d29516ce1168958962189b65953` after the in-range dependency update in this PR.
Direct dependencies are the lockfile resolution of `package.json`.
`h3` and `nf3` are transitives of Nitro. `@electric-sql/pglite` left the lockfile with the Nitro bump (#48). `better-auth` and its transitives (`better-call`, `jose`, `kysely`, `pg`, `pg-connection-string`) left the lockfile with sign-in (#33).
The app no longer imports `pg`, `kysely`, or PGLite since the D1 move (#19), and `@types/pg` is gone from the lockfile.
`package.json` overrides `nf3` to 0.4.5, `cross-spawn` to 7.1.1, `js-yaml` to 4.3.3, `undici` to 7.30.4 and `ws` to 8.23.4, all recorded in `bun.lock`. Remove each override once its dependents ship a compatible fixed version. The cross-spawn pin clears its critical/high advisories on 2026-12-20. The nf3 pin clears its bundled moderate advisories on 2026-12-20. The js-yaml pin clears GHSA-2xrw-5p2q-h55j (high, Uncontrolled Resource Consumption, >=4.0.0 <4.3.3) on 2027-01-01. The undici 7.30.4 pin clears the 13 NVD CVE entries fixed in that release on 2027-01-01. The ws 8.23.4 pin clears GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr, GHSA-8862-65x6-997w and GHSA-25qv-j4h4-x525 on 2027-01-01.
CVE cells marked `none found` are OSV lookups for that exact version on 2026-10-13; `jsqr` 1.4.0 and `uqr` 0.1.3 (#36) were looked up on 2026-11-06. `h3` 2.0.7, `nitro` 3.0.260903-beta and sharp 0.35.5 were looked up on 2026-10-20. `wrangler` 4.177.0, miniflare 5.20261217.1 and undici 7.30.4 were version-checked against the NVD fixed ranges on 2027-01-01. `ws` 8.23.4 was checked with `bun audit` on 2027-01-01.
Cells marked `not checked` were not queried.
Transitive advisories from `bun audit` are named on the declared package row.
`nf3` 0.4.5 and its bundled semver 7.8.6, tinyglobby 0.2.17 and @vercel/nft 1.11.23 were checked against OSV on 2026-12-20; no advisories were returned. The shipped nf3 bundle was also inspected directly because Bun does not audit bundled dependencies.

| Name                          | Version         | License           | Critical update | CVEs                                                                                                                                                                                                                                                                                      |
| ----------------------------- | --------------- | ----------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| @eslint/js                    | 9.39.5          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @fontsource-variable/figtree  | 5.3.0           | OFL-1.1           | not checked     | none found                                                                                                                                                                                                                                                                                |
| @fontsource-variable/fraunces | 5.3.0           | OFL-1.1           | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-accordion     | 1.3.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-alert-dialog  | 1.2.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-avatar        | 1.3.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-checkbox      | 1.4.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-collapsible   | 1.2.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-dialog        | 1.3.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-dropdown-menu | 2.2.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-label         | 2.1.17          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-popover       | 1.3.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-progress      | 1.2.1           | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-radio-group   | 1.5.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-scroll-area   | 1.4.0           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-select        | 2.4.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-separator     | 1.2.0           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-slider        | 1.6.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-slot          | 1.5.0           | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-switch        | 1.4.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-tabs          | 1.2.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-toggle        | 1.2.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-toggle-group  | 1.2.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @radix-ui/react-tooltip       | 1.4.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @tailwindcss/vite             | 4.3.3           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @tanstack/react-query         | 5.104.2         | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| @tanstack/react-router        | 1.171.0         | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| @tanstack/react-start         | 1.170.1         | MIT               | semver 6.3.2, js-yaml 4.3.3 (transitive) | GHSA-rfgr-cjwv-66j6 (moderate ReDoS in semver 6.x) fixed by the semver@6 override to 6.3.2; audited 2026-12-30. GHSA-2xrw-5p2q-h55j (high, Uncontrolled Resource Consumption in js-yaml >=4.0.0 <4.3.3, via xmlbuilder2) fixed by the js-yaml override to 4.3.3; audited 2027-01-01. |
| @tanstack/react-table         | 8.21.3          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @tanstack/router-plugin       | 1.170.1         | MIT               | semver 6.3.2 (transitive) | GHSA-rfgr-cjwv-66j6 (moderate ReDoS in semver 6.x) fixed by the semver@6 override to 6.3.2; audited 2026-12-30. |
| @types/node                   | 22.20.5         | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @types/react                  | 19.3.0          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @types/react-dom              | 19.3.0          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @types/web-push               | 3.6.4           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| @vitejs/plugin-react          | 5.2.0           | MIT               | semver 6.3.2 (transitive) | GHSA-rfgr-cjwv-66j6 (moderate ReDoS in semver 6.x) fixed by the semver@6 override to 6.3.2; audited 2026-12-30. |
| class-variance-authority      | 0.7.1           | Apache-2.0        | not checked     | none found                                                                                                                                                                                                                                                                                |
| clsx                          | 2.1.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| cmdk                          | 1.1.1           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| date-fns                      | 4.4.0           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| eslint                        | 9.39.5          | MIT               | js-yaml 4.3.3 (transitive) | GHSA-2xrw-5p2q-h55j (high, Uncontrolled Resource Consumption in js-yaml >=4.0.0 <4.3.3) fixed by the js-yaml override to 4.3.3; audited 2027-01-01. |
| eslint-config-prettier        | 10.1.8          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| eslint-plugin-prettier        | 5.5.7           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| eslint-plugin-react-hooks     | 5.2.0           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| eslint-plugin-react-refresh   | 0.4.26          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| globals                       | 15.15.0         | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| h3                            | 2.0.7           | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| jsqr                          | 1.4.0           | Apache-2.0        |                 | none found                                                                                                                                                                                                                                                                                |
| lightningcss                  | 1.33.0          | MPL-2.0           | not checked     | none found                                                                                                                                                                                                                                                                                |
| lucide-react                  | 0.510.0         | ISC               |                 | none found                                                                                                                                                                                                                                                                                |
| nf3                           | 0.4.5           | MIT               | nf3 0.4.5; semver 7.8.6; tinyglobby 0.2.17 | GHSA-rfgr-cjwv-66j6, GHSA-3g3m-2fjr-6pw4, and GHSA-c6wh-w8c3-cv3g are mitigated: semver 7.8.6 is used, tinyglobby 0.2.17 replaces glob, and Range parsing and glob are absent from the shipped bundle (OSV and direct inspection, 2026-12-20). |
| nitro                         | 3.0.260903-beta | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| playwright                    | 1.64.0          | Apache-2.0        | not checked     | none found                                                                                                                                                                                                                                                                                |
| prettier                      | 3.9.10          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| react                         | 19.3.0          | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| react-day-picker              | 9.14.0          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| react-dom                     | 19.3.0          | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| react-resizable-panels        | 4.14.5          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| recharts                      | 2.15.4          | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| seroval                       | 1.9.4           | MIT               |                 | none found (GHSA-f86p-h4j2-7qgj fixed in 1.6.11 and GHSA-9wx9-5pv9-3349 fixed in 1.6.10; audited 2026-12-20) |
| seroval-plugins               | 1.9.1           | MIT               |                 | none found (audited 2026-12-20) |
| sonner                        | 2.0.8           | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| tailwind-merge                | 3.7.0           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| tailwindcss                   | 4.3.3           | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| tw-animate-css                | 1.4.0           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| typescript                    | 5.9.3           | Apache-2.0        | not checked     | none found                                                                                                                                                                                                                                                                                |
| typescript-eslint             | 8.79.0          | MIT               |                 | none found (8.79.0 moved to minimatch 11 and semver 7.8.6; audited 2026-12-30) |
| uqr                           | 0.1.3           | MIT               |                 | none found                                                                                                                                                                                                                                                                                |
| vaul                          | 1.1.2           | MIT               | not checked     | none found                                                                                                                                                                                                                                                                                |
| vite                          | 8.3.7           | MIT               |                 | none found (GHSA-p4f5-76q4-ffq7 fixed in 8.3.7; audited 2026-12-20)                                                                                                                                                                                                                                                                                |
| web-push                      | 4.0.0           | MPL-2.0           | not checked     | none found (bun audit --prod on 2026-12-20)                                                                                                                                       |
| wrangler                      | 4.177.0         | MIT OR Apache-2.0 | semver 7.8.6 (transitive) | wrangler 4.177.0 installs miniflare 5.20261217.1, workerd 1.20261217.1 and sharp 0.35.5. Its CLI externalizes undici and declares 8.13.1; the override resolves the loaded package to 7.30.4. This clears the 13 NVD CVE entries fixed in 7.30.4, including CVE-2026-141997 and CVE-2026-133890; CVE-2026-109383 and CVE-2026-109829 remain cleared. sharp's semver 7.x is pinned to 7.8.6 by override: GHSA-rfgr-cjwv-66j6 (moderate ReDoS; audited 2026-12-30). |
| ws                            | 8.23.4          | MIT               | 8.23.4 (security override) | GHSA-rx28-c24h-x234 and GHSA-w7p6-25gg-jppr fixed in 8.23.2; GHSA-8862-65x6-997w and GHSA-25qv-j4h4-x525 fixed in 8.23.4; audited 2027-01-01. |
| zod                           | 4.6.7           | MIT               |                 | none found                                                                                                                                                                                                                                                                               |
| zustand                       | 5.0.15          | MIT               |                 | none found                                                                                                                                                                                                                                                                                |

## Assets

Checked against the xAI legal pages on 2026-10-14. Credit the publisher as SpaceXAI LLC (xAI). Bica does not use xAI or Grok logos and does not claim endorsement.

### Share card image

`public/og.jpg` is an AI-generated illustration. **Created with Grok.**

The [Brand Guidelines](https://x.ai/legal/brand-guidelines) (dated 2025-02-14), Content Attribution, require one of these phrases, legible and noticeable, wherever Grok-generated material is published: "Written with Grok" / "Created with Grok". The [Consumer Terms of Service](https://x.ai/legal/terms-of-service) (updated 2026-10-12) §4 require that attribution, and an AI-generated disclosure when Output is published. Do not remove a Grok watermark where one exists.

### Scene illustrations (Mistral AI)

These 27 files in `public/scenes/` are AI-generated illustrations, produced on
2026-11-15 with Mistral AI — BFL FLUX1.1 [pro] Ultra via the la plateforme
`image_generation` built-in tool (ADR 0009, issue #93/#102). The [Mistral
Terms of Use](https://mistral.ai/terms-of-use/) assign all intellectual
property rights in the output to the user and require no attribution phrase;
Bica discloses them as AI-generated (EU AI Act Art. 50). They replaced the
former Grok-generated scenes in the same change. The three social-scene additions (ADR 0021, issue #136: `colleagues.jpg`, `family-lunch.jpg`, `friends.jpg`) are new illustrations, generated on 2026-11-18 via `scripts/scene-regen` with the same Mistral AI `image_generation` tool (BFL FLUX1.1 [pro] Ultra) — not reuses of the `office.jpg` / `dinner.jpg` / `terrace.jpg` art. The four follow-up additions that split the most-reused scenes (`centro-saude.jpg`, `phone-call.jpg`, `shared-table.jpg`, `texting.jpg`) are placeholders copying the current `phone.jpg` / `tasca.jpg` art until `scripts/scene-regen/regen-scenes.mjs --only=centro-saude,phone-call,shared-table,texting` runs with `MISTRAL_API_KEY`; from then on they are new Mistral illustrations like the rest.

- `public/scenes/balcony.jpg`
- `public/scenes/books.jpg`
- `public/scenes/cafe.jpg`
- `public/scenes/centro-saude.jpg`
- `public/scenes/colleagues.jpg`
- `public/scenes/dinner.jpg`
- `public/scenes/doorway.jpg`
- `public/scenes/farmacia.jpg`
- `public/scenes/family-lunch.jpg`
- `public/scenes/friends.jpg`
- `public/scenes/kitchen-radio.jpg`
- `public/scenes/market.jpg`
- `public/scenes/miradouro.jpg`
- `public/scenes/office.jpg`
- `public/scenes/padaria.jpg`
- `public/scenes/pastelaria.jpg`
- `public/scenes/phone.jpg`
- `public/scenes/phone-call.jpg`
- `public/scenes/radio.jpg`
- `public/scenes/shared-table.jpg`
- `public/scenes/stairwell.jpg`
- `public/scenes/street.jpg`
- `public/scenes/tasca.jpg`
- `public/scenes/terrace.jpg`
- `public/scenes/texting.jpg`
- `public/scenes/ticket.jpg`
- `public/scenes/tram.jpg`

### App icon and mark

These files are **original artwork — not AI-generated**, so no AI attribution
is owed. The mark is founded on the `azulejo-logo` from the owner's Bica
library (Mistral document library), vendored verbatim as
`scripts/icon-regen/azulejo-logo.svg` and hand-adapted to the Bica palette as
SVG in `scripts/icon-regen/mark.svg` (maskable variant
`scripts/icon-regen/mark-maskable.svg`, ADR 0010, issue #104 re-opened); the
PNGs are local rasterizations produced by `scripts/icon-regen/regen-icons.mjs`.
`src/components/azulejo-mark.tsx` only renders `/favicon.svg` and is not
artwork itself.

- `public/favicon.svg`
- `public/icon-180.png`
- `public/icon-192.png`
- `public/icon-512.png`
- `public/icon-maskable-192.png`
- `public/icon-maskable-512.png`
- `src/components/azulejo-mark.tsx`

### Mistral AI mark

- `public/brand/mistral-mark.svg`

The Mistral AI logo (trademark of Mistral AI, © Mistral AI), vendored from the
hiato project and shown inline next to the "Mistral AI" credits on the About
page. Used for attribution only; Bica does not claim endorsement. The
Conversas API itself is a service, not an asset (see below).

### Fonts and icons

- Figtree and Fraunces (`@fontsource-variable/figtree`, `@fontsource-variable/fraunces`) are OFL-1.1, bundled and self-hosted.
- Icons are `lucide-react` (ISC).

### Course text, speech, and Conversas

- Lesson, verb, grammar, reading, and radio texts in `src/data/*.ts` are original course content under the repo MIT license. No corpus or third-party word list was copied. Station names in `src/data/radio.ts` (Antena 1, Antena 2, TSF, Rádio Municipal, Carris) are references only.
- `src/lib/tts.ts` ships no voices. Speech uses the Web Speech API and a European Portuguese voice provided by the device. No license row.
- Conversas calls the Mistral AI API (`MISTRAL_API_KEY`; global endpoint by default, EU-only processing via `MISTRAL_API_BASE=https://api.eu.mistral.ai/v1`, console-signed DPA — ADR 0006). That is a service, not an asset. Replies are AI-generated with Mistral AI.

### Notable licenses

`lightningcss` is MPL-2.0 (file-level copyleft, build-time only). `class-variance-authority`, `typescript`, and `playwright` are Apache-2.0; keep each package's NOTICE with that package. `wrangler` is `MIT OR Apache-2.0`.

`bun run licenses:check` runs `scripts/licenses-check.mjs`, which reads Bun's built-in `bun pm licenses --prod --json` inventory and fails CI when a production dependency uses a license outside the allow-list in that script. (The former `license-checker-rseidelsohn` gate was removed: its dependency chain pulled vulnerable glob, minimatch and semver versions, and its newer majors require Node 24.) Two production licenses are allowed beyond the permissive SPDX set, each named here:

- `CC-BY-4.0`: `caniuse-lite` is build-time only (reaches the tree via `@tanstack/router-plugin` > `@babel/core` > `browserslist`; not in `.output`). caniuse data by Alexis Deveria, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
- `Unlicense`: `isbot` (via `@tanstack/react-router`). Public-domain dedication.

`victory-vendor` (via `recharts`) is `MIT AND ISC`. The conjunction is on the allow-list because both identifiers are already allowed.

## Keeping this current

`.github/workflows/ci.yml` runs `bun run deps:check` and `bun run licenses:check` on every pull request and every push to `main`.
`bun run deps:check` runs `scripts/deps-check.mjs` on Bun (`bun scripts/deps-check.mjs`) and exits non-zero on problems. It fails closed: a tool, registry or lock problem never prints "all up to date" or "deps check passed".

1. Outdated: each direct dependency is patch, minor, major or prerelease. In-range patch and minor updates are a warning; `--strict` makes them a failure. A `latest` whose `engines.node` excludes Node 22 is skipped.
2. `bun.lock` must be lockfile version 2. Every package entry has a `sha512-` integrity and the default registry. The root workspace matches `package.json`. `bun install --frozen-lockfile --dry-run` must exit 0. Every `overrides` pin is recorded and applied.
3. GitHub Actions: every `uses:` under `.github/workflows` must be pinned to a 40-character commit SHA with a `# vX.Y.Z` comment.
4. This file: every direct dependency and listed transitive matches its locked version in `bun.lock`.

The outdated step needs network access.

### Adding a dependency

`bun add <pkg>`. No dependency install scripts run: `bunfig.toml` sets `[install] ignoreScripts = true` and `package.json` sets `"trustedDependencies": []`, so Bun's built-in default-trusted list (esbuild, sharp, workerd and others) does not apply. Bun 1.4.4 honours the empty list (it is recorded in `bun.lock`); `bunfig.toml` stays as defense in depth for older Bun versions (1.4.2 ignored an empty list and ran workerd's postinstall) and for `bun add`. `bun pm untrusted` therefore lists workerd's `postinstall` as blocked, which is expected. bica needs no install scripts (`build:cf`, the built tests and the wrangler dry-runs pass without them). A package that needs one takes a reviewed change to both settings. Never run `bun audit fix` unread: it rewrites exact `overrides` pins.

### Deferred updates

`nitro` is pinned at `3.0.260903-beta` (#48). The 3.0.260610-beta upgrade candidate is closed.

| Package                     | Locked          | Latest          | Why deferred                                                                  |
| --------------------------- | --------------- | --------------- | ----------------------------------------------------------------------------- |
| eslint, @eslint/js          | 9.39.5          | 10.12.0, 10.0.1 | major                                                                         |
| eslint-plugin-react-hooks   | 5.2.0           | 7.1.1           | major; adds rules                                                             |
| eslint-plugin-react-refresh | 0.4.26          | 0.5.7           | 0.x minor counts as major                                                     |
| globals                     | 15.15.0         | 17.13.0         | major                                                                         |
| @vitejs/plugin-react        | 5.2.0           | 6.1.2           | major                                                                         |
| @tanstack/react-table       | 8.21.3          | 9.3.1           | major                                                                         |
| @types/node                 | 22.20.5         | 26.6.5          | should follow the runtime's Node major                                        |
| lucide-react                | 0.510.0         | 1.56.0          | major                                                                         |
| react-day-picker            | 9.14.0          | 10.0.2          | major                                                                         |
| recharts                    | 2.15.4          | 3.10.1          | major; 2.x is deprecated upstream, so this needs its own migration            |
| typescript                  | 5.9.3           | 7.0.2           | major                                                                         |
