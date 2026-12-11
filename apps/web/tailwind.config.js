/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{html,js,svelte,ts}'],
  // Status badges and dots are named from the status at runtime
  // (`badge-{status}`), so Tailwind never sees the full class name in the
  // source and would drop them. Keep every one.
  safelist: [
    ...['waiting', 'in_progress', 'completed', 'cannot_repair', 'awaiting_return', 'offsite', 'returned'].flatMap((s) => [`badge-${s}`, `status-dot-${s}`]),
    ...['scheduled', 'active', 'cancelled'].map((s) => `badge-${s}`),
  ],
  theme: {
    extend: {
      colors: {
        // One step darker than Tailwind's slate-500 (#64748b), which is only
        // 4.3:1 on the pale grey page background and fails WCAG AA. This is
        // 5.2:1 there and 5.7:1 on white. Hints and secondary text use it.
        slate: { 500: '#5b687c' },
        // The `brand` scale is driven by CSS custom properties so each cafe can
        // override its primary colour at runtime (see src/lib/brand.ts). The
        // defaults baked into app.css are the Circularity teal scale.
        brand: {
          50: 'rgb(var(--brand-50) / <alpha-value>)',
          100: 'rgb(var(--brand-100) / <alpha-value>)',
          200: 'rgb(var(--brand-200) / <alpha-value>)',
          300: 'rgb(var(--brand-300) / <alpha-value>)',
          400: 'rgb(var(--brand-400) / <alpha-value>)',
          500: 'rgb(var(--brand-500) / <alpha-value>)',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
          800: 'rgb(var(--brand-800) / <alpha-value>)',
          900: 'rgb(var(--brand-900) / <alpha-value>)',
        },
        // The `accent` scale themes call-to-action buttons independently of the
        // brand colour (defaults to the same teal — see app.css / brand.ts).
        accent: {
          50: 'rgb(var(--accent-50) / <alpha-value>)',
          100: 'rgb(var(--accent-100) / <alpha-value>)',
          200: 'rgb(var(--accent-200) / <alpha-value>)',
          300: 'rgb(var(--accent-300) / <alpha-value>)',
          400: 'rgb(var(--accent-400) / <alpha-value>)',
          500: 'rgb(var(--accent-500) / <alpha-value>)',
          600: 'rgb(var(--accent-600) / <alpha-value>)',
          700: 'rgb(var(--accent-700) / <alpha-value>)',
          800: 'rgb(var(--accent-800) / <alpha-value>)',
          900: 'rgb(var(--accent-900) / <alpha-value>)',
        },
        // Supporting colours. `pine`, `clay`, `sun` and `sage` all follow the
        // cafe's own two colours, so a page never mixes a cafe's palette with
        // Circularity's. `paper` (page background) and `ink` (body text) stay
        // fixed: they are near-neutral and work under any brand colour.
        //   pine  → headings and strong text
        //   clay  → small warm accents (eyebrows, meta icons)
        //   sun   → highlight badges
        //   sage  → soft tinted surfaces and section bands
        pine: 'rgb(var(--brand-700) / <alpha-value>)',
        clay: 'rgb(var(--accent-600) / <alpha-value>)',
        sun: 'rgb(var(--accent-500) / <alpha-value>)',
        sage: 'rgb(var(--brand-100) / <alpha-value>)',
        paper: '#FBF7EF',
        ink: '#1C2622',
      },
      // The smallest text is 13 px, not Tailwind's 12 px. Most people who use
      // the hub are retired, and 12 px labels and hints were hard to read.
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.125rem' }],
      },
      // A soft two-part shadow for tickets and person cards. It lives in the
      // theme so it adds to a ring (border) instead of replacing it.
      boxShadow: {
        card: '0 1px 0 rgb(15 23 42 / 0.04), 0 2px 6px -2px rgb(15 23 42 / 0.08)',
      },
      fontFamily: {
        // Body/UI (`sans`) and display headings (`display`) read CSS variables
        // so a cafe can switch typeface; defaults (Circularity Mulish/Fraunces)
        // and every selectable family are self-hosted via @fontsource-variable
        // (see +layout.svelte) to work offline and satisfy the app's CSP.
        sans: ['var(--font-sans)'],
        display: ['var(--font-display)'],
      },
    },
  },
  plugins: [],
};
