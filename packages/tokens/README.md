# @rvnw/tokens

Shared design tokens (Tailwind v4 CSS-first `@theme`) for `apps/site` and `apps/hq`.

## Usage

In your app's global CSS entrypoint, after `@import "tailwindcss";`:

```css
@import "@rvnw/tokens/tokens.css";
```

## Fonts are NOT included in the CSS import

`next/font/google` requires a call site inside each Next.js app — it cannot
be re-exported from a shared CSS file. Each app must load the fonts itself
and bind them to the same CSS variable names this package expects:

```ts
const publicSans = Public_Sans({ variable: "--font-public-sans", ... });
const instrumentSans = Instrument_Sans({ variable: "--font-instrument-sans", ... });
const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains-mono", ... });
```

See `apps/site/src/app/layout.tsx` for the reference implementation.

## Spacing tokens are `--space-*`, not `--spacing-*`

Tailwind v4 treats a `--spacing-<n>` theme variable as a direct override of
its built-in numeric spacing scale (the thing that makes `p-4` mean
`1rem`). Defining `--spacing-4` here would silently redefine every
`p-4`/`m-8`/`gap-4` utility already in use across `apps/site`. The
`--space-*` tokens in `tokens.css` are reference values only — consume them
via arbitrary-value syntax, e.g. `p-[var(--space-24)]`, not as a
replacement for Tailwind's default spacing scale.
