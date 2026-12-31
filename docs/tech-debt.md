# Technical Debt Register

Known technical debt in this repository, with where it comes from and the fix we'd make. Scheduling, owners and priority live in Notion (RVNW Studios — Website & Lead Generation); this file records the technical facts.

Don't fix an entry as a side effect of other work. Each one gets its own branch, and dependency changes need Marcos's approval.

## Deprecated dependencies

Source: Netlify production build `6b367b56a37a8f6faddbff33` (main@225c1f3, 2026-12-31, npm 11.21.3, Node 24.24.0). The branch has the same dependency tree.

| Package | How it gets in | Risk | Fix |
|---|---|---|---|
| `@react-email/components@1.0.12` and 19 `@react-email/*` subpackages (`body`, `button`, `code-block`, `code-inline`, `column`, `container`, `font`, `head`, `heading`, `hr`, `html`, `img`, `link`, `markdown`, `preview`, `row`, `section`, `tailwind`, `text`) | Direct dependency of `apps/site`. Used by `src/emails/ConfirmationEmail.tsx` and `src/emails/InternalNotificationEmail.tsx`. npm says "Package no longer supported." | Highest of the three. Both inquiry emails render through it and it gets no more fixes. | Move to React Email's supported package on a dedicated branch. Check the current migration path first, then compare rendered HTML of both emails before and after, and send to Resend's test address only. |
| `uuid@10.0.0` | Transitive: `next-sanity` → peer `sanity@6.11.0` → `@sanity/cli@8.4.2` → `typeid-js@1.2.0`. Not used by site runtime code. | Low. It's only in the Sanity CLI path. | Clears when Sanity updates `typeid-js`. Re-check on the next `next-sanity` or `sanity` upgrade. |
| `eslint@9.39.5` (dev) | Direct dev dependency of `apps/site` and `apps/hq` (`"eslint": "^9"`), and a peer of `eslint-config-next@16.3.1`. | Low. Lint only, nothing ships. | Move to the supported ESLint major once `eslint-config-next` supports it. |

## npm install scripts not covered by `allowScripts`

npm 11.21.3 warns that two packages run install scripts not covered by an `allowScripts` policy:

| Package | Script | How it gets in |
|---|---|---|
| `esbuild@0.28.2` | `postinstall: node install.js` (checks the platform binary) | `next-sanity` → peer `sanity@6.11.0` → `@sanity/cli` → `@sanity/cli-core` → `vite-node` → `vite` → `tsx@4.23.12` |
| `unrs-resolver@1.12.2` (dev) | `postinstall: node postinstall.js` | `eslint-config-next@16.3.1` → `eslint-import-resolver-typescript@3.10.1` |

Risk: if a later npm blocks scripts that aren't approved, these installs could break or stop checking their native binaries. Neither package is in the site's runtime bundle.

Fix: review them with `npm install-scripts ls`, then add an explicit policy: approve these two by name and keep the default for everything else. This is a persistent install-policy change, so it needs Marcos's approval.

## Other build observations

- `next-sanity` declares `sanity` as a peer, so npm installs the whole Studio and CLI into the site (1,304 packages per install). The site only reads content. Revisit if install time or audit noise becomes a problem, and don't fix it with `--legacy-peer-deps` without testing.
- Netlify finds no build cache ("Failed to fetch cache", "No build cache found"), so every build installs and compiles from scratch. It's harmless, but builds are slower.
- `next/font/google` downloads fonts during the build. Deploy preview `6b35ab91` failed once on a transient font resolution error, and a retry passed. Self-hosting the fonts with `next/font/local` removes that network dependency.
- `metadataBase` was missing on `main`, so Open Graph URLs resolved to `http://localhost:3000`. Fixed on `feat/website-p0-foundation` (commit `6f2f038`, `metadataBase: new URL(SITE_URL)`); the branch build shows no warning.
