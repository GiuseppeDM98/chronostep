# 01 · Theme system: worlds, the picker, the account's choice

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: nothing. Unblocks: 02, 03, 04, and every later spec that draws a screen.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`.

- **There is one look.** `src/app/globals.css:26-116` holds sixteen colour tokens and
  `--shadow-panel` in three blocks: `:root`, `:root[data-theme="dark"]`, and a
  `@media (prefers-color-scheme: dark)` block that repeats the dark values word for word
  (lines 89-116). A second look would be two more copies of that repetition.
- **The only choice is light, dark or system**, kept per device: `src/hooks/useTheme.tsx:23-25`
  (`ThemePreference`, key `chronostep.theme`), stamped before paint by `THEME_BOOTSTRAP` in
  `src/app/layout.tsx:53-60`, offered by `src/components/ThemeToggle.tsx` in the header
  (`src/components/AppShell.tsx:504`). Nothing about appearance is stored on the account.
- **Type and shape are not themable.** The two faces are wired as Tailwind families
  (`tailwind.config.js:38-43`) and written into 130 `font-mono` and 73 `font-prose` class strings
  across 14 files; the verdict's size, weight and tracking live in `text-verdict` /
  `text-verdict-lg` (`tailwind.config.js:53-54`) and `src/components/Verdict.tsx:81-83`. A world
  that wants its own face for titles and labels has nothing to hold on to.
- **`font-mono` means two things.** DESIGN.md's Two Registers Rule sets figures *and* control labels
  in JetBrains Mono. A world that changes the label face must not change a figure, and today the
  two are the same class.
- **The browser chrome colour is fixed** to two hex values (`src/app/layout.tsx:38-43`).
- **The header is one row that wraps when it is crowded** (`src/components/AppShell.tsx:470`). One
  more control in it does not fit at 390, and the box button (10) and a seventh nav entry (16) are
  still to come.

## 2. Goal and criteria

A person can choose the app's *world* (theme) from a settings page; the choice follows the account
to every device; light/dark/system stays a per-device choice. This spec ships the mechanism, the
picker, a header with room for what the series adds to it, and the world **Erg as colours only** —
so there are two worlds to choose between and the whole path can be verified. Erg's costume (type,
slab, sun) is spec 02.

| # | Criterion | Proof |
|---|---|---|
| C1 | With nothing chosen, everything below the header is pixel-identical to before, in light and dark, at 1440 and 390, and so is the sign-in wall. The header is the one thing that changes, and what is below it moves by the difference in its height | Before/after pairs of all seven routes × 2 modes × 2 widths, taken on both sides with the header out of the page (`div.min-h-screen > header { display: none }`), and of the sign-in wall as it is: zero differing pixels, counted in one line of the artifact. The header has pairs of its own (§ 7) |
| C2 | `/settings` exists, opens with a verdict, and offers «Modalità» (this device) and «Tema» (the account) | Capture at 1440 and 390, both modes; `readSettings` checks in `test:verdicts` |
| C3 | Choosing Erg changes every screen at once, with no reload, and survives a reload with no flash of the previous world | Browser script: click, read `data-world` on `<html>`, reload with a `MutationObserver` installed by `addInitScript` that records the first attribute value seen: it must be `erg` on the first frame. Same script: `<meta name="theme-color">` exists before the first paint and holds Erg's colour for the mode |
| C4 | The choice is stored on the account and applied on another device | Script: choose Erg in context A; open context B (fresh storage) with the same account; after sign-in `<html data-world>` is `erg`; read `userSettings/<uid>` from the emulator with the client SDK: `world == "erg"` |
| C5 | Another account cannot read or write that document; the demo account cannot write its own | `test:rules`, pairs of the same shape (§ 6) |
| C6 | The demo account can still choose a world; it is kept on the device only, and the page says so | Script as `admin@example.com`: choose Erg, no write attempted (network log has no `userSettings` write), sentence present, Erg still there after a reload |
| C7 | Every text token of every world clears WCAG AA on every surface it can sit on, and the three judgement hues stay apart from each other, from ink and from the accent | `npm run test:themes` (§ 6), red when one token is nudged |
| C8 | The un-chosen mode follows the operating system, live | Script: `emulateMedia({ colorScheme })` flips `data-theme` with no stored preference; with a stored one it does not |
| C9 | A world name the app does not know (written by a newer build, or by hand) is ignored, not applied | Unit check on `readWorld`; script: put `"nope"` in storage and in the document, `data-world` stays absent |
| C10 | If the rules are not deployed yet, the app works: the world comes from the device and only `/settings` says the account could not be read | Script against the emulator with the `userSettings` rule removed from a temporary rules file |
| C11 | No element is both a label and a figure: nothing in `src/` carries `font-mono` together with `uppercase`, and everything marked `data-numeric` carries `font-mono` itself | Source check in `test:themes` |
| C12 | The header is two rows at every width from 320: wordmark and account controls above, the nav below. Only the nav scrolls sideways, and the page never does | Script at 320, 360, 390, 640, 768, 1024, 1440, 1920: the wordmark's box and «Esci»'s share a row, the nav's box starts below both, the header is 87px tall, `document.documentElement.scrollWidth` equals `clientWidth`; Tab through the nav: no focus ring is cut |
| C13 | A choice stays: with the account on Erg, choosing Verdetto leaves Verdetto on screen before the save ends, after it, and when the save is refused | Script: `data-world` read at the three moments, the third with a rules file that refuses the write; after the accepted save the page says the theme is on the account, with no read of `userSettings` after the write |
| C14 | One account's world is not handed to the next: an account that has chosen none gets Verdetto on a device where another account chose Erg | Script in one tab: A chooses Erg and signs out, B (no document) signs in: `data-world` is absent once B's read has ended; A signs in again: `erg`. Unit checks on `worldAfterRead` |

What the owner must see in the artifact: the two-row header before and after, at 1440 and 390; the
settings page in both modes; Oggi and one task in Erg (colours only), light and dark; the sentence
the demo account reads.

## 3. Decisions

**The owner's** (2026-12-25): D18 the world is saved on the account, the mode per device · D19 the
worlds are Verdetto, Erg, Fucina, Parsec · D21 worlds are our own, with our own names · D38 those
four names · D29 themes come first in the series · **D45** the header always has two rows: above,
the wordmark, the box button (from 10), the mode, «Impostazioni», the e-mail and «Esci»; below, the
navigation, which scrolls sideways when it does not fit. This spec builds it · **D51** the app's word
is «task», everywhere.

**Adopted, reversible:**

- **A1 · The world is `data-world`, the mode stays `data-theme`.** `data-theme` and the key
  `chronostep.theme` already mean light/dark in the stylesheet, in Tailwind's `darkMode`, in
  `scripts/screenshots.mjs:85` and in WORKFLOW.md § 3. Renaming them would touch every capture
  plan for no gain.
- **A2 · `data-theme` is always stamped, resolved.** The bootstrap writes `light` or `dark` even
  when the preference is "system", and the provider re-stamps on an OS change. This deletes the
  duplicated `@media` block instead of multiplying it by four worlds.
- **A3 · Verdetto is the absence of `data-world`.** The default world stamps nothing, so a build
  with no stored choice renders exactly today's markup.
- **A4 · The account wins over the device.** When the account's document names a known world that
  differs from the device's, the account's is applied and written to the device. This happens once
  per successful read, never in answer to a choice made on the page.
- **A5 · The picker lives on a new page, `/settings`** («Impostazioni»), linked from the header's
  upper row. The six nav links are unchanged. The three-state mode toggle stays in the header
  too: it is the one appearance control used often.
- **A6 · Erg ships here as colours only.** Its costume is spec 02. Until then its picker entry
  reads «Erg» with the description «Sabbia di giorno, notte blu».
- **A7 · The browser chrome colour comes from a hex in the registry**, checked against `--ground`
  by a test, never from `getComputedStyle` (it returns `lab()`, not what was authored).
- **A91 · Below 640px «Impostazioni» is a drawn 32px icon** with the word as its accessible name. The
  upper row does not wrap: at 320 the word does not fit, and at 390 it leaves 17px, less than a world
  with wider labels or the box button needs.
- **A92 · A save that has been waiting for twenty seconds says so.** With no connection a Firestore
  write neither fails nor ends; the world is already on screen, so one line is enough.
- **A93 · The device remembers whose world it holds.** A different account that has chosen none gets
  Verdetto, not the world of whoever used the device before.
- **A94 · The person's own words that are mono today stay JetBrains Mono**: tags, and a task's or a
  step's title on a metadata line. They never take a world's label face, its capitals or its
  tracking.
- **A91a · `/settings` says where the theme is kept in five ways** — on the account, being saved, on
  this device only, not chosen yet, demo account — so that it never claims a save that did not
  happen.

## 4. The solution

### 4.1 Shared contracts introduced here

Identical in every spec that uses them (index § Contracts): **K1** `WorldId`, `WORLDS`,
`DEFAULT_WORLD`, `WORLD_META`, `readWorld`, `APPEARANCE_BOOTSTRAP` · **K2** the token names · **K3**
the component classes `cs-verdict`, `cs-label`, `cs-control` and the `data-cs` hooks · **K4**
`UserSettings`, `useSettings()`, the collection `userSettings`.

### 4.2 `src/lib/worlds.ts` (new, pure, no `"use client"`)

The root layout is a server component and inlines the bootstrap, so this module must import
nothing from React or Firebase.

```ts
/**
 * The worlds a person can choose between, and the script that stamps the choice before paint.
 *
 * Two independent choices meet on <html>: the MODE (`data-theme`, light or dark, kept per device)
 * and the WORLD (`data-world`, kept on the account). The default world stamps nothing, so markup
 * with no choice in it is the markup the app always had.
 */
export const WORLDS = ["verdetto", "erg"] as const;
export type WorldId = (typeof WORLDS)[number];
export const DEFAULT_WORLD: WorldId = "verdetto";

export const WORLD_STORAGE_KEY = "chronostep.world";
/** The uid of the account the stored world belongs to. */
export const WORLD_OWNER_STORAGE_KEY = "chronostep.world.owner";
export const MODE_STORAGE_KEY = "chronostep.theme";

export type WorldMeta = {
  /** Shown in the picker. A name of ours: a world copies nobody's. */
  name: string;
  description: string;
  /** The browser chrome colour per mode: `--ground` as hex. A test holds the two together. */
  themeColor: { light: string; dark: string };
};

export const WORLD_META: Record<WorldId, WorldMeta> = {
  verdetto: {
    name: "Verdetto",
    description: "Il tema di sempre: neutro, freddo, senza ornamenti",
    themeColor: { light: "#f5f7fa", dark: "#0f1114" },
  },
  erg: {
    name: "Erg",
    description: "Sabbia di giorno, notte blu",
    themeColor: { light: "#e6d7bd", dark: "#080e1a" },
  },
};

export const isWorldId = (value: unknown): value is WorldId =>
  typeof value === "string" && (WORLDS as readonly string[]).includes(value);

/** A stored or received value, read without trusting it. Anything unknown is the default. */
export const readWorld = (value: unknown): WorldId => (isWorldId(value) ? value : DEFAULT_WORLD);

/**
 * The world to show once an account's settings have been read.
 *
 * What the account chose wins over the device. An account that has chosen nothing keeps the world
 * on screen only when the device holds it for that same account, or for nobody.
 */
export const worldAfterRead = (input: {
  saved: unknown;
  onScreen: WorldId;
  deviceOwner: string | null;
  uid: string;
}): WorldId => {
  if (isWorldId(input.saved)) return input.saved;
  return input.deviceOwner === null || input.deviceOwner === input.uid
    ? input.onScreen
    : DEFAULT_WORLD;
};

/** Where the world on screen is kept, so that the settings page claims only what is true. */
export type WorldKept = "account" | "saving" | "device" | "unchosen" | "demo";

export const whereWorldIsKept = (input: {
  saved: unknown;
  onScreen: WorldId;
  canSave: boolean;
  saving: boolean;
}): WorldKept => {
  if (!input.canSave) return "demo";
  if (input.saving) return "saving";
  if (input.saved === input.onScreen) return "account";
  return input.saved === undefined && input.onScreen === DEFAULT_WORLD ? "unchosen" : "device";
};

const THEME_COLORS = Object.fromEntries(WORLDS.map((id) => [id, WORLD_META[id].themeColor]));

/**
 * Runs blocking in <head>. Built from WORLDS so the list cannot drift from the registry.
 * It never throws: a browser with site data blocked gets the default world in the OS's mode.
 * It makes the theme-color element itself: React writes a <meta> after the head's own children,
 * so one rendered by the layout would not exist yet when this runs.
 */
export const APPEARANCE_BOOTSTRAP = `(function(){var d=document.documentElement,m=null,w=null;
try{m=localStorage.getItem(${JSON.stringify(MODE_STORAGE_KEY)});w=localStorage.getItem(${JSON.stringify(WORLD_STORAGE_KEY)})}catch(e){}
var dark=m==="dark"||(m!=="light"&&!!window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);
var mode=dark?"dark":"light",world=${JSON.stringify(DEFAULT_WORLD)};
d.setAttribute("data-theme",mode);
if(${JSON.stringify(WORLDS.filter((id) => id !== DEFAULT_WORLD))}.indexOf(w)>=0){world=w;d.setAttribute("data-world",w);}
var t=document.createElement("meta");t.setAttribute("name","theme-color");
t.setAttribute("content",${JSON.stringify(THEME_COLORS)}[world][mode]);document.head.appendChild(t);})();`;
```

The `themeColor` values are `toHex` (4.3) of each `--ground`, computed on 2026-12-25; the test in
§ 6 holds them to the stylesheet. Verdetto's dark value replaces today's `#22242a`, which matched
no token.

### 4.3 `src/lib/colorMath.ts` (new, pure)

```ts
/**
 * Colour arithmetic for the theme checks: OKLCH to sRGB, WCAG contrast, OKLab distance.
 *
 * It exists so that "every text token clears AA in every world" is computed from the stylesheet
 * rather than believed. Nothing at runtime depends on it except the registry's themeColor check.
 */
export type Oklch = { l: number; c: number; h: number };

export const parseOklch = (value: string): Oklch | null => {
  const match = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(value);
  return match ? { l: Number(match[1]), c: Number(match[2]), h: Number(match[3]) } : null;
};

const toOklab = ({ l, c, h }: Oklch): [number, number, number] => {
  const radians = (h * Math.PI) / 180;
  return [l, c * Math.cos(radians), c * Math.sin(radians)];
};

/** Linear-light sRGB, each channel clamped into gamut. */
export const toLinearSrgb = (color: Oklch): [number, number, number] => {
  const [L, a, b] = toOklab(color);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
};

const relativeLuminance = (color: Oklch): number => {
  const [r, g, b] = toLinearSrgb(color);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2.1 contrast ratio, 1 to 21. */
export const contrastRatio = (a: Oklch, b: Oklch): number => {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** Euclidean distance in OKLab, times 100. Under about 12, two hues read as one at text size. */
export const okDistance = (a: Oklch, b: Oklch): number => {
  const [x, y] = [toOklab(a), toOklab(b)];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

export const toHex = (color: Oklch): string =>
  "#" +
  toLinearSrgb(color)
    .map((channel) => {
      const encoded = channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
      return Math.round(encoded * 255).toString(16).padStart(2, "0");
    })
    .join("");
```

### 4.4 `src/app/globals.css`

**Selectors.** A token block is an attribute selector with no `:root` in front, so the picker can
put a world on a preview element. The default world also answers to its own name, for a Verdetto
preview drawn inside an Erg page.

```css
:root,
[data-world="verdetto"] { color-scheme: light; /* today's light values, unchanged */ }

:root[data-theme="dark"],
[data-world="verdetto"][data-theme="dark"] { color-scheme: dark; /* today's dark values, unchanged */ }

[data-world="erg"] { color-scheme: light; /* Erg light, below */ }
[data-world="erg"][data-theme="dark"] { color-scheme: dark; /* Erg dark, below */ }
```

A world's blocks come after the default's: the selectors weigh the same and the later one wins.

Delete the `@media (prefers-color-scheme: dark)` block (A2) and rewrite the comment above it: the
un-toggled state still follows the OS, and it is the bootstrap that reads it. The comment at the top
of the file is rewritten too: colour carries judgement, and `--accent` a world's identity on marks;
JetBrains Mono is the face of figures, and labels take the world's label face.

**Token names (K2).** Every world defines all of these in both modes: `--ground --panel --sunken
--line --line-strong --ink --ink-muted --good --good-field --warn --warn-field --bad --bad-field
--inverse-ground --inverse-ink --focus --accent --shadow-panel`. `--accent` is new: the world's
identity colour, for marks and never for words. In Verdetto it equals `--ink` in both modes.

**Erg, colours only** (verified with the checker of § 6 on 2026-12-25):

```css
[data-world="erg"] {
  color-scheme: light;
  --ground: oklch(0.885 0.038 82);
  --panel: oklch(0.925 0.030 84);
  --sunken: oklch(0.848 0.042 80);
  --line: oklch(0.775 0.042 78);
  --line-strong: oklch(0.63 0.045 75);
  --ink: oklch(0.19 0.012 70);
  --ink-muted: oklch(0.385 0.025 70);
  --good: oklch(0.41 0.125 174);
  --good-field: oklch(0.86 0.055 150);
  /* A dark mustard, not an amber: on sand an amber dark enough to read sits too close to the red. */
  --warn: oklch(0.455 0.096 90);
  --warn-field: oklch(0.84 0.085 70);
  --bad: oklch(0.43 0.16 27);
  --bad-field: oklch(0.85 0.06 28);
  --inverse-ground: oklch(0.19 0.012 70);
  --inverse-ink: oklch(0.925 0.030 84);
  --focus: oklch(0.42 0.13 255);
  --accent: oklch(0.42 0.13 255);
  --shadow-panel: 0 1px 2px oklch(0.19 0.012 70 / 0.08), 0 8px 24px oklch(0.19 0.012 70 / 0.07);
}

[data-world="erg"][data-theme="dark"] {
  color-scheme: dark;
  --ground: oklch(0.165 0.028 262);
  --panel: oklch(0.205 0.030 262);
  --sunken: oklch(0.135 0.025 262);
  --line: oklch(0.295 0.032 262);
  --line-strong: oklch(0.42 0.035 260);
  --ink: oklch(0.93 0.032 85);
  --ink-muted: oklch(0.745 0.032 85);
  --good: oklch(0.80 0.14 155);
  --good-field: oklch(0.29 0.055 160);
  --warn: oklch(0.83 0.135 75);
  --warn-field: oklch(0.31 0.055 75);
  --bad: oklch(0.73 0.165 24);
  --bad-field: oklch(0.30 0.065 22);
  --inverse-ground: oklch(0.93 0.032 85);
  --inverse-ink: oklch(0.165 0.028 262);
  --focus: oklch(0.74 0.12 245);
  --accent: oklch(0.74 0.12 245);
  --shadow-panel: 0 1px 2px oklch(0 0 0 / 0.45), 0 8px 24px oklch(0 0 0 / 0.32);
}
```

**Type and shape tokens**, defined once on `:root` with today's values, so Verdetto does not move:

```css
:root {
  --font-display: var(--font-prose), Georgia, "Times New Roman", serif;
  --font-label: var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace;
  --verdict-size: 2.125rem;
  --verdict-leading: 2.5rem;
  --verdict-tracking: -0.021em;
  --verdict-size-lg: 2.75rem;
  --verdict-leading-lg: 3.1rem;
  --verdict-tracking-lg: -0.024em;
  --verdict-weight: 600;
  --verdict-style: normal;
  --verdict-transform: none;
  --verdict-measure: 68ch;
  --label-size: 0.6875rem;
  /* 0.05em, not the 0.08em of `text-micro`: every label today also carries `tracking-wider`. */
  --label-tracking: 0.05em;
  --control-tracking: 0em;
  --control-transform: none;
}
```

**Component classes (K3)**, in `@layer components`:

```css
@layer components {
  /* The verdict sentence. A world restyles it through the --verdict-* tokens, never by selector. */
  .cs-verdict {
    max-width: var(--verdict-measure);
    font-family: var(--font-display);
    font-size: var(--verdict-size);
    line-height: var(--verdict-leading);
    font-weight: var(--verdict-weight);
    font-style: var(--verdict-style);
    letter-spacing: var(--verdict-tracking);
    text-transform: var(--verdict-transform);
  }
  @media (min-width: 640px) {
    .cs-verdict[data-size="large"] {
      font-size: var(--verdict-size-lg);
      line-height: var(--verdict-leading-lg);
      letter-spacing: var(--verdict-tracking-lg);
    }
  }
  /* A word that names a thing: section headings, field labels, status chips. */
  .cs-label {
    font-family: var(--font-label);
    font-size: var(--label-size);
    line-height: 1rem;
    letter-spacing: var(--label-tracking);
    text-transform: uppercase;
  }
  /* A word that names an action or a place: buttons, nav, quiet links, the dateline. */
  .cs-control {
    font-family: var(--font-label);
    letter-spacing: var(--control-tracking);
    text-transform: var(--control-transform);
  }
}
```

### 4.5 `tailwind.config.js`

Add `accent: "var(--accent)"` to `colors`; the comment on `mono` becomes «The instrument: every
duration, count, date and time.» Nothing else: the three classes above are plain CSS, and
`font-prose` / `font-mono` keep their meaning (the voice, the figure).

### 4.6 The sweep: labels stop being `font-mono`

Each of the 130 `font-mono` uses is decided by the first of these lines that fits it, read in this
order:

1. **It is `font-mono text-micro uppercase tracking-wider`**: replace those four classes with
   `cs-label`, keeping colour, weight and spacing classes. It is a label even when it names a date,
   a month or a status: section headings, `Field`'s label, `StatusChip`, the day headings of
   Timeline (`src/app/timeline/page.tsx:189`), the months of Insights
   (`src/app/insights/page.tsx:634`), the status `<select>` of the step tree
   (`src/app/tasks/[id]/page.tsx:638`).
2. **It is uppercase in any other way** — `font-mono text-tiny uppercase tracking-wider` (the «Leggo
   i dati…» lines, «Le tue risposte») and the two wordmarks, `text-micro` with `tracking-[0.2em]`
   (`src/components/AppShell.tsx:328` and `:471`): replace only `font-mono` with `cs-control`. The
   size and tracking utilities stay, and they win over the component class, so nothing moves.
3. **It is the dateline of `Verdict`**, a phrase even when it holds a date: `cs-control`.
4. **It shows a value from the data** — a duration, count, date, time, percentage, numbering gutter,
   e-mail address, the value of a select or of a date, number or tag input, anything with
   `data-numeric` — **or the person's own words** (A94): `#tag`, «su *step*»
   (`src/app/timeline/page.tsx:228`, `src/app/tasks/[id]/page.tsx:758`), the task's title under a
   step (`src/app/insights/page.tsx:563`). It **stays `font-mono`**.
5. **Any other word** — `Button`, the raw buttons of `Dialog` and of the session bar, nav links,
   filters, quiet links such as «Tutti i task →» and «Parti dalle tue note →», «Esci», «Riprova»; a
   hint («Puoi scegliere più di una risposta.»), an error's detail (`src/app/page.tsx:111`), a
   dialog's description, «Priorità …», «· task nuovo»: replace `font-mono` with `cs-control`,
   keeping the size class.

Two elements marked `data-numeric` are mono only by inheritance and gain `font-mono` of their own:
the deadline in the task page's dateline (`src/app/tasks/[id]/page.tsx:465`) and the total beside
«Work log» (`:703`).

`Verdict.tsx`: the heading's class becomes `mt-3 cs-verdict text-ink` with
`data-size={size}`; `max-w-measure`, `font-prose`, `font-semibold`, `text-verdict` and
`sm:text-verdict-lg` leave that element (the tokens carry them). The detail paragraph keeps
`font-prose` and `max-w-measure`. The two other headings set like a verdict take the same class,
with no `data-size`: the sign-in greeting (`src/components/AppShell.tsx:329`) and the «not found»
heading of the task page (`src/app/tasks/[id]/page.tsx:435`); both lose `font-prose text-verdict
font-semibold` and gain `cs-verdict`, and `max-w-none` where they had no measure before.

**Hooks (K3).** Add `data-cs` attributes, which later specs select on and which change nothing
now: `header` on the `<header>` in `AppShell`, `wordmark` on its link, `nav` on the `<nav>`,
`verdict` on `Verdict`'s `<section>` (which also takes `data-size={size}`), `dateline` on its
dateline, `section` on every `<section>` that opens with a `cs-label` heading, `rows` on every
ruled list (a `<ul>` or `<ol>` carrying `border-t border-line`), `marker` on the 8px square of a
decision row (`src/app/page.tsx:175-184`), `auth` on `AuthWall`'s root, `dialog` on `Dialog`'s
panel and `title` on its `<h2>` (`src/components/Dialog.tsx:150`), `button` on `Button` (with
`data-variant={variant}`), `field` on `TextInput`, `TextArea`, `Select` and `DateInput`, `note`
on `ErrorNote` and on the read-only band.

The active nav link's `border-ink` becomes `border-accent`.

### 4.7 `src/hooks/useTheme.tsx`, `layout.tsx`, `ThemeToggle.tsx`

`ThemeProvider` keeps mode and gains the world. Changes:

- `setPreference("system")` no longer removes `data-theme`: it stamps the resolved value. The
  `matchMedia` listener stamps the new value when the OS changes while the preference is `system`.
- New in the context: `world: WorldId` and `setWorld(next: WorldId, owner: string): void`, where
  `owner` is the uid the world belongs to. `setWorld` writes `WORLD_STORAGE_KEY` (removing it for the
  default) and `WORLD_OWNER_STORAGE_KEY`, and sets or removes `data-world`.
- One function, `stampThemeColor()`, reads `data-world` and `data-theme` off `<html>` and writes
  `WORLD_META[world].themeColor[mode]` into the `<meta name="theme-color">` the bootstrap made. It
  runs after each of the three stamps above.
- **Nothing is stamped at mount.** The first render assumes `verdetto` and `light`, like the server's
  markup, while `<html>` already carries the right attributes: an effect that stamped from state
  would flash the light default. The mount effect only reads, the world from the attribute
  (`readWorld(document.documentElement.getAttribute("data-world"))`).
- The comment at the top of the file is rewritten: `data-theme` is always stamped, resolved, and
  choosing "system" removes only the stored preference.

`layout.tsx`: the inline script becomes `APPEARANCE_BOOTSTRAP`, and `viewport.themeColor` is removed
with nothing in its place: the bootstrap makes the element. The comment on `jetbrainsMono` stops
naming control labels. The direction contract stays word for word: it describes Verdetto.

`ThemeToggle.tsx` gains `labelled?: boolean` (default `false`). When true each option shows
«Sistema», «Chiaro» or «Scuro» beside its icon (`cs-control text-tiny`, `h-8 px-3`), and that word is
its accessible name in place of the `aria-label`. The group is labelled «Modalità» in both places:
«Tema» is now the name of the world's group.

### 4.8 Settings on the account (K4)

`src/lib/types.ts`:

```ts
/** What an account has chosen about the app itself. One document per account: its id is the uid. */
export interface UserSettings {
  userId: EntityId;
  /** A WorldId. Kept as a string: a newer build may have written a world this one does not know. */
  world?: string;
  updatedAt: IsoDateTimeString;
}
```

`src/hooks/useSettings.tsx` (new): `SettingsProvider`, mounted in `providers.tsx` inside
`AuthProvider` and outside `TimerProvider`; the comment at the top of that file names it.

```ts
export type SettingsStore = {
  /** Empty until the account's document has been read; empty also when it does not exist. */
  settings: Partial<UserSettings>;
  isLoaded: boolean;
  /** Set when the document could not be read. Only the settings page shows it. */
  loadError: string | null;
  /** False for the demo account: its choices stay on the device. */
  canSave: boolean;
  /**
   * Merge-writes the patch, then takes it into `settings` without a second read. Rejects, leaving
   * `settings` as it was, when the write fails; resolves without writing when `canSave` is false.
   */
  save: (patch: SettingsPatch) => Promise<void>;
  /**
   * Adds one entry to a list on the server, never by writing the list back: two additions, or two
   * devices, cannot lose each other's. Otherwise it behaves as `save`.
   */
  addToList: (field: SettingsList, entry: unknown) => Promise<void>;
  retry: () => void;
};

export type SettingsPatch = Partial<Omit<UserSettings, "userId" | "updatedAt">>;
export type SettingsList = "vocabulary" | "mutedTerms";
```

The body of the provider (`EMPTY` is `{ uid: null, settings: {}, isLoaded: false, loadError: null }`,
`db` is `getFirestore(firebaseApp)`):

```tsx
const uid = user?.uid ?? null;
const canSave = user !== null && !isDemoAccount(user.email);
const [held, setHeld] = useState<Held>(EMPTY);
const [attempt, setAttempt] = useState(0);
// The world saves of the account signed in now: a read that crosses one does not undo it.
const worldSaves = useRef({ uid, started: 0, waiting: 0 });

useEffect(() => {
  if (!uid) {
    setHeld(EMPTY);
    return;
  }
  if (worldSaves.current.uid !== uid) worldSaves.current = { uid, started: 0, waiting: 0 };
  const saves = worldSaves.current;
  const startedBefore = saves.started;
  let active = true;
  setHeld({ ...EMPTY, uid });
  getDocFromServer(doc(db, "userSettings", uid)).then(
    (found) => {
      if (!active) return;
      const settings = (found.data() ?? {}) as Partial<UserSettings>;
      setHeld({ uid, settings, isLoaded: true, loadError: null });
      if (saves.waiting > 0 || saves.started !== startedBefore) return;
      const onScreen = readWorld(document.documentElement.getAttribute("data-world"));
      const deviceOwner = readWorldOwner();
      setWorld(worldAfterRead({ saved: settings.world, onScreen, deviceOwner, uid }), uid);
    },
    () => {
      if (active) setHeld({ ...EMPTY, uid, loadError: "Le impostazioni non sono arrivate dal server." });
    },
  );
  return () => {
    active = false;
  };
}, [attempt, setWorld, uid]);

const write = useCallback(
  async (fields: Record<string, unknown>, take: (now: Partial<UserSettings>) => Partial<UserSettings>) => {
    if (!uid) throw new Error("Non hai effettuato l'accesso.");
    if (!canSave) return;
    const saves = worldSaves.current;
    const isWorld = "world" in fields;
    if (isWorld) {
      saves.started += 1;
      saves.waiting += 1;
    }
    const updatedAt = new Date().toISOString();
    try {
      await setDoc(doc(db, "userSettings", uid), { userId: uid, ...fields, updatedAt }, { merge: true });
    } catch {
      // The SDK's own words are in English and name permissions, not what happened to the choice.
      throw new Error("Il salvataggio sul tuo account non è riuscito.");
    } finally {
      if (isWorld) saves.waiting -= 1;
    }
    setHeld((now) =>
      now.uid === uid ? { ...now, settings: { ...now.settings, ...take(now.settings), updatedAt } } : now,
    );
  },
  [canSave, uid],
);

const save = useCallback((patch: SettingsPatch) => write(patch, () => patch), [write]);

const addToList = useCallback(
  (field: SettingsList, entry: unknown) =>
    write({ [field]: arrayUnion(entry) }, (now) => {
      const list = (now as Record<string, unknown>)[field];
      return { [field]: [...(Array.isArray(list) ? list : []), entry] } as Partial<UserSettings>;
    }),
  [write],
);
```

- The document is read at every sign-in — the same account coming back included — and on `retry`.
- `readWorldOwner()`, in `useTheme.tsx`, returns what `WORLD_OWNER_STORAGE_KEY` holds, or `null` when
  it is empty or storage is blocked.
- What it hands out belongs to the account signed in now: `held` is compared while rendering with
  `belongsTo` (`src/lib/aiAccess.ts`), as the task store does, and `EMPTY` is handed out otherwise.
- A4 lives in the end of the read and nowhere else: no effect compares `settings.world` with the
  world on screen, because between a choice and its save the two differ and the effect would undo
  the choice. A read that fails changes no world.
- On a device that has not seen the account before, the app is in Verdetto until the read ends, then
  changes once.
- `addToList` has no caller until spec 12, which declares the two fields and tightens `entry`.

### 4.9 `firestore.rules`

```
function validSettings(data) {
  return data.userId == request.auth.uid &&
    (data.get('world', null) == null || (data.world is string && data.world.size() <= 40));
}

// One document per account, named by the uid. The id is the ownership: nobody else's uid can
// match, and a read of a document that does not exist yet is allowed because nothing here
// reads `resource`.
// Unlike the other collections, the shape is checked on update too: the document is always
// written with merge and every field is optional, so an older document stays writable.
match /userSettings/{uid} {
  allow read: if signedIn() && request.auth.uid == uid;
  allow create, update: if mayWrite() && request.auth.uid == uid &&
                           validSettings(request.resource.data);
  allow delete: if false;
}
```

### 4.10 `/settings` and the header

`src/app/settings/page.tsx` (new, client component, `max-w-4xl`, inside `AppShell`).

- **Verdict** from a new `readSettings` in `src/lib/verdicts.ts`:

```ts
export type SettingsInput = {
  worldName: string;
  mode: "light" | "dark";
  followsSystem: boolean;
  kept: WorldKept;
  loadError: boolean;
};

const KEPT_SENTENCE: Record<WorldKept, string> = {
  account: "Il tema è salvato sul tuo account e ti segue su ogni dispositivo. ",
  // Nothing is claimed while the save is going: it is neither on the account nor refused.
  saving: "",
  device:
    "Il tema per ora è solo su questo dispositivo: sceglilo di nuovo per salvarlo sul tuo account. ",
  unchosen:
    "Non hai ancora scelto un tema: quello che scegli si salva sul tuo account e ti segue su ogni dispositivo. ",
  demo: "Su questo account di prova il tema resta su questo dispositivo. ",
};

export const readSettings = (input: SettingsInput): Verdict => {
  if (input.loadError) {
    return {
      headline: "Non riesco a leggere le impostazioni del tuo account.",
      sentiment: "bad",
      detail: [text("Il tema è quello di questo dispositivo; il resto non l'ho potuto leggere.")],
      isSparse: false,
    };
  }
  const kept = KEPT_SENTENCE[input.kept];
  const modeWord = input.mode === "dark" ? "scuro" : "chiaro";
  return {
    headline: `Stai usando ${input.worldName}, in ${modeWord}.`,
    sentiment: "neutral",
    detail: [
      ...(kept ? [text(kept)] : []),
      text(
        input.followsSystem
          ? "Chiaro o scuro lo decide il sistema, e vale per questo dispositivo."
          : "Chiaro o scuro lo hai scelto tu, e vale per questo dispositivo.",
      ),
    ],
    isSparse: false,
  };
};
```

- **Until `isLoaded` or `loadError`** the page shows only «Leggo i dati…», as the others do: no
  sentence about the account before the account has answered, and no choice while a read is going.
- **Section «Modalità»**, with the hint «questo dispositivo» (`cs-control text-tiny
  text-ink-muted`): `<ThemeToggle labelled />`.
- **Section «Tema»**, with the hint «il tuo account»: `src/components/WorldPicker.tsx` (new). A
  `role="radiogroup"` labelled by the section's heading; one `role="radio"` button per entry of
  `WORLDS`, arrow keys move the selection as in a native radio group. Each button holds a preview and
  two lines: the name (`font-prose text-lead`) and the description (`font-prose text-tiny
  text-ink-muted`). The preview is two strips, the light one above the dark one, each a `<span
  data-world={id} data-theme="light|dark">` 2.75rem tall painted `bg-ground`, holding a rule in
  `line-strong`, the letters «Aa» in `ink` and three 8px squares in `good`, `warn`, `bad`. The
  selected button has a 2px `ink` border; the others a 1px `line`. Grid: two columns from 640px, one
  below.
- Choosing a world, the selected one included, calls `setWorld(id, uid)` at once, then
  `save({ world: id })` through `useAsyncAction`. The radios are never disabled while a save is
  pending: a disabled one drops the focus and the next arrow key. The last choice wins, because
  Firestore sends an account's writes in order. `kept` is `whereWorldIsKept({ saved: settings.world,
  onScreen: world, canSave, saving: pending })`.
- A refused save shows an `ErrorNote` with «Riprova» and **keeps the world on screen** (the device
  has it; the account does not yet). «Riprova» saves the world on screen, not the one that failed. At
  the next read the account wins again (A4).
- A save still pending twenty seconds after the last choice (`SLOW_SAVE_MS = 20_000` in the picker)
  shows, with `role="status"`: «Il tema è cambiato qui; il salvataggio sull'account non è ancora
  confermato.» The line goes when the save ends.
- `loadError` shows an `ErrorNote` holding that sentence, with `retry`; the two sections stay usable
  below it.

**The header** (`AppShell.tsx`, D45) is two rows at every width. The upper row neither wraps nor
scrolls; the e-mail is the one thing in it that shortens. The nav is the one thing that scrolls
sideways, inside its own row:

```tsx
<header data-cs="header" className="border-b border-line bg-panel">
  <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-6 pt-3 sm:gap-4">
    <Link
      href="/"
      data-cs="wordmark"
      className="cs-control shrink-0 text-micro uppercase tracking-[0.2em] text-ink no-underline"
    >
      ChronoStep
    </Link>
    <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-4">
      <ThemeToggle />
      <Link
        href="/settings"
        title="Impostazioni"
        aria-current={isActive("/settings") ? "page" : undefined}
        className={`cs-control grid h-8 w-8 shrink-0 place-items-center text-tiny no-underline transition-colors hover:text-ink sm:block sm:h-auto sm:w-auto ${
          isActive("/settings") ? "font-medium text-ink" : "text-ink-muted"
        }`}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4 sm:hidden">
          <path d="M2 5h6M12 5h2M2 11h2M8 11h6" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          <circle cx="10" cy="5" r="2" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="6" cy="11" r="2" fill="none" stroke="currentColor" strokeWidth="1.25" />
        </svg>
        <span className="sr-only sm:not-sr-only">Impostazioni</span>
      </Link>
      <span
        className="hidden min-w-0 truncate font-mono text-tiny text-ink-muted sm:block"
        title={user.email ?? user.uid}
      >
        {user.email ?? user.uid}
      </span>
      {/* «Esci»: as today, with `cs-control` in place of `font-mono`, plus `shrink-0`. */}
    </div>
  </div>
  <nav
    aria-label="Sezioni"
    data-cs="nav"
    className="mx-auto flex h-10 w-full max-w-6xl items-center gap-x-5 overflow-x-auto px-6"
  >
    {/* The six links, as today, with `cs-control` and `border-accent`. */}
  </nav>
</header>
```

At 320 the upper row takes 271 of its 272px. The nav's fixed 40px keep the header at a whole number
of pixels (87) and leave the focus ring room: a box that scrolls sideways also clips what sticks out
above and below. The comment above the nav is rewritten: the nav has a row of its own at every width
and scrolls in it, because wrapping made a column one line per link tall.

## 5. Constraints and traps

- **«Never introduce a text colour lighter than `--ink-muted`»** (AGENTS.md). Here it means: a new
  world gets no extra text token; `--accent` never colours a word. The test of C7 is what keeps
  this true for a world nobody has looked at in the other mode.
- **«Colour means judgement, nothing else.»** Here: the picker's three squares are the only place
  judgement hues appear without a judgement, and they are `aria-hidden` swatches inside a preview.
- **The Opaque Token Rule** (DESIGN.md): tokens are whole `oklch()` values; `--shadow-panel` is
  the only place an alpha appears. Do not write `bg-accent/50`.
- **«A page outlives a sign-out»** (AGENTS.md). `SettingsProvider` sits above `AccountBoundary`,
  so it answers for the account itself: state is kept with the uid it was read for, and the world on
  the device with the uid it was chosen by.
- **«Every async action gets `useAsyncAction`. It disables the control while in flight»**
  (AGENTS.md). Here the action goes through it and the radios stay enabled (4.10): choosing twice is
  not a duplicate, it is a change of mind.
- **With no connection a write waits; it does not fail.** `ErrorNote` appears for a refused save only;
  a waiting one gets the line of 4.10.
- **Do not render `<meta name="theme-color">` from React.** React writes it after the head's own
  children, where the bootstrap cannot find it, and on hydration looks for an element with the same
  `content`: one the bootstrap had changed would be left there and a second one added.
- **`useSearchParams`** is not used on `/settings`; no Suspense boundary is needed.
- **A brand-new custom property can read empty on a running dev server** (seen in another repo of
  the owner's): if a token reads `""`, stop `next dev`, delete `.next/dev`, start again, before
  concluding anything.
- **Tailwind scans documents and comments.** Never write a class with a placeholder in its value
  (`bg-[var(--…)]` with an ellipsis) in a comment or a document: the scanner emits it and the
  build fails on every page.
- **`next/font` variables sit on `<html>`** already (`layout.tsx:91`); keep them there.
- **Phase E here is `firestore.rules`**: the pair is own document accepted, another uid's refused.

## 6. Tests

New suite `npm run test:themes` → `node --import ./tests/register-hooks.mjs tests/themes.test.mts`,
added to `npm test` right after `test:verdicts`.

| Check | Mutation that turns it red |
|---|---|
| Every world × mode block in `globals.css` defines every name in K2 | Delete `--accent` from Erg dark |
| `ink`, `ink-muted`, `good`, `warn`, `bad` ≥ 4.5:1 on `ground`, `panel`, `sunken`; `ink` ≥ 4.5:1 on the three fields; `ink-muted` ≥ 4.5:1 on `warn-field` and `bad-field`; `bad` ≥ 4.5:1 on `bad-field`; `inverse-ink` on `inverse-ground` ≥ 4.5:1; `focus` ≥ 3:1 on `ground` and `panel` | Set Erg light `--warn` to `oklch(0.52 0.096 90)`; and, for the fields, Erg dark `--bad-field` to `oklch(0.36 0.065 22)` |
| `okDistance`: good~warn ≥ 15, good~bad ≥ 15, warn~bad ≥ 12; warn, bad, good ≥ 10 from `ink`; warn ≥ 9 from `ink-muted`; when `accent` differs from `ink`, accent ≥ 12 from each judgement hue; each field ≥ 3 from `ground` | Set Erg light `--warn` back to `oklch(0.43 0.10 52)` |
| `WORLD_META[id].themeColor[mode]` equals `toHex(parseOklch(--ground))` | Change one hex digit |
| `APPEARANCE_BOOTSTRAP` run in `node:vm` with a fake `window` (`matchMedia`), `localStorage` and `document` (`documentElement`, `createElement`, `head`): stored dark → `dark`; nothing stored + OS dark → `dark`; stored light + OS dark → `light`; stored `erg` → `data-world="erg"`; stored `nope` → no attribute; `localStorage` that throws → `light`, no throw. In each case one `theme-color` element is appended, with the `themeColor` of that world and mode | Replace `>=0` with `>0` in the script; and, for the colour, `[world]` with `["verdetto"]` |
| `readWorld("nope")`, `readWorld(null)`, `readWorld(7)` are `verdetto` | Make `isWorldId` return true |
| `worldAfterRead`: a known saved world wins over the one on screen; nothing saved → the world on screen when the device's owner is this uid or nobody, `verdetto` when it is another; a saved `"nope"` counts as nothing saved | Return `onScreen` whoever the owner is |
| `whereWorldIsKept`: one case for each of the five answers, and saved `erg` with `verdetto` on screen → `device` | Return `account` when `saved` is any known world |
| No `className` in `src/**/*.tsx` holds both `font-mono` and `uppercase`; `controls.tsx`'s `Button` holds `cs-control` | Put `font-mono text-micro uppercase` back on `Field`'s label |
| Every element of `src/**/*.tsx` with the attribute `data-numeric` has `font-mono` in its own `className` | Take `font-mono` off the deadline in the task page's dateline |
| `contrastRatio` of black on white is 21 (± 0.01); `toHex` of `oklch(1 0 0)` is `#ffffff` | Drop the `+ 0.05` |

The block reader lives in the test file: it walks the rules of `globals.css`, splits each selector
list on commas, and accepts a selector that matches `^(?::root|\[data-world="([a-z]+)"\])(\[data-theme="dark"\])?$`
(`:root` counting as `verdetto`); declarations of the same world and mode merge.

`test:verdicts`: `readSettings` — the headline names world and mode; each value of `kept` brings its
own sentence and `saving` brings none; a load error outranks everything and is `bad`. Mutations: swap
the `account` and `demo` sentences; move the `loadError` branch to the end.

`test:rules` gains the checks below; CLAUDE.md takes the count the suite prints:

| Check | Mutation |
|---|---|
| alice creates and updates `userSettings/alice` | Remove the `match` block |
| alice reads `userSettings/alice` before it exists | Reference `resource.data` in `read` |
| bob cannot read `userSettings/alice` | `allow read: if signedIn()` |
| bob cannot write `userSettings/alice`, even with `userId: "bob"` | Drop `request.auth.uid == uid` from the write |
| alice cannot write `userSettings/alice` with `userId: "bob"`, nor with a `world` of 41 characters | Empty `validSettings` |
| the demo account cannot write its own document, and can read it | Replace `mayWrite()` with `signedIn()` |
| alice merges `arrayUnion` of two different entries into `vocabulary`, one write each: both are there | Make the rule's `create, update` only `create` |

## 7. Verification

Server, identities and seed as in WORKFLOW.md § 3. Captures: `cattura.mjs`, clock fixed after
seeding, locale `it-IT`, zone `Europe/Rome`.

**Before** (on `0e5b4a2`): `/`, `/tasks`, `/tasks/preventivo-rossi`, `/timeline`, `/report`,
`/insights`, `/capture` × light, dark × 1440, 390, with the header out of the page (a `script` step
that adds the style of C1) — 28 captures; the sign-in wall × 2 modes × 1440; the header alone on `/`
× 2 modes × 1440, 768, 390.

**After**: the same 36 — the first 30 declared `identica`, the 6 of the header `cambia` — plus, in
Verdetto, `/settings` × 2 modes × 1440, 390; `/settings` as the demo account and with a failed read,
light, 1440 and 390; `/settings` after a refused save, light, 1440. In Erg: the eight routes, the
«Nuovo task» dialog and the sign-in wall × 2 modes × 1440; `/` and `/settings` × 2 modes × 390. Erg is
set through `chronostep.world`, and these captures come before phase C, which leaves a choice on the
seeded account.

| Phase | Expected |
|---|---|
| A | The 30 pairs are identical (C1); the header is two rows at every width (C12). A task is created, a step's status changed, a Cattura proposal refused with the fake key: all as before |
| B | `<html>` carries `data-theme` on first paint with no stored preference; Erg chosen → `data-world="erg"`; one `<meta name="theme-color">` in the page, with the colour of the world and mode on screen, after a reload, a change of mode and a change of world |
| C | C3, C4, C8, C9, C13, C14; choosing Verdetto again removes the attribute and `chronostep.world`; the account's document then holds `world: "verdetto"` |
| D | With the client SDK under the test user: `setDoc` of a 41-character world is refused; `getDocFromServer` of another uid's document is refused |
| E | C5, C6, C10 |
| F | Look: the settings page and the Erg captures, overflow probe at 390. Use: arrow keys move between the worlds and the focus ring is visible in Erg dark; a save refused by the rules (a temporary rules file with `allow create, update: if false` on `userSettings`) shows the error and keeps the world, and «Riprova» with the real rules back saves it; a save made offline shows the line of 4.10 after twenty seconds, and the line goes when the connection returns. Read: the page's sentences listed with what each claims; an agent that has not read this spec says what «il tuo account» and «questo dispositivo» mean to it |
| G | Emulators and `next dev` stopped by PID; the temporary rules files of C10 and F removed; `firebase.json` as before |

Impact on who uses the app: the header becomes two rows with one new link, and the page starts 28px
lower on a wide screen, 8px higher on a phone. Nothing else until a world is chosen.

Owner's steps, named: **`firebase deploy --only firestore:rules`** before the merge (a secret of the
owner's, the Firebase login); and, after it, on the live site with his own account: choose Erg,
reload, open the app on a second device.

## 8. Rollout

1. The owner deploys the rules **before** the merge: the new code reads a collection the old rules
   refuse. C10 is what makes the order safe rather than required: with the old rules the app works
   and only `/settings` shows the read error.
2. Merge into `main` on «ok, unisci»; Vercel deploys.
3. Measure on the live site, with the public demo account: the sign-in wall renders, `/settings` shows
   no read error, Erg survives a reload on the device. That account cannot write, so whether the
   choice reaches an account and a second device is the owner's step of § 7. The refusal between two
   accounts is held by `test:rules` and is not probed live.

## 9. Documentation

- **DESIGN.md**: a new section «Worlds» after «Overview»: the two attributes, the token contract
  K2, the three component classes K3 and the label/figure rule of 4.6, `--accent` («identity, never
  a word»). The front-matter colours stay Verdetto's. Sentences that change:
  - Two Registers Rule: *a control label takes the world's label face, which in Verdetto is
    JetBrains Mono; a figure is always JetBrains Mono*. «Do set every … control label in JetBrains
    Mono» becomes «Do set every duration, count, date and time in JetBrains Mono», and labels take
    `cs-label` and `cs-control`.
  - Judgement-Only Rule: «…it is `ink`, `ink-muted`, a rule, or `--accent` on a mark that names the
    world, never on a word».
  - Navigation and Layout: two header rows at every width, what sits in each, the nav that scrolls
    in its own; the active item's border is `accent`. The e-mail and the word «Impostazioni» are
    hidden below 640px.
  - Shapes: 2px borders are the active nav item's and the selected theme's.
  - Label: `+0.05em`, the tracking the labels have.
  - «Do ship both themes»: a new token needs a value in every world block, light and dark, and
    `test:themes` says so.
- **`.impeccable/design.json`**: the same rules, refreshed by the documenter, told **merge**; the
  sentence on the `prefers-color-scheme` block goes; `WorldPicker` enters its components.
- **`doc/guide/temi.md`** (new): how to add a world (blocks, registry entry, `themeColor` from
  `toHex`, the suite), the selector shapes the suite reads, and three traps of § 5: the custom property that
  reads empty, the class with a placeholder, the `theme-color` element.
- **AGENTS.md**: Code organization gains `settings/page.tsx`, `WorldPicker`, `useSettings`, `worlds`,
  `colorMath` and the themes suite; Commands and Local development gain `test:themes`. Rules that are
  easy to break gains «Never set a label in `font-mono`», with the five lines of 4.6 in short; the
  `ensureCanWrite` rule gains «The writes outside the store are those of `useSettings`: they check
  `canSave` themselves and, for the demo account, resolve without writing, because the choice is kept
  on the device»; the `useAsyncAction` rule gains the exception of the theme radios; «both themes»
  becomes «every theme, light and dark». Data model gains `userSettings`.
- **CLAUDE.md**: Main modules, Tests (six suites, `test:themes`, the new `test:rules` count),
  High-level architecture (`SettingsProvider`), «Latest».
- **SETUP.md § 7.1**: «on all three collections» → «on every collection».
- **WORKFLOW.md § 3**: «Two themes» becomes two lines: the mode key as today, and the world key
  `chronostep.world`; a change that touches colour is captured in both modes **of every world**.
  `npm test` order gains `test:themes` right after `test:verdicts`. «The pages» gains `/settings`.
- **`scripts/screenshots.mjs`**: `ROUTES` gains `{ path: "/settings", name: "impostazioni" }`; a
  `SCREENSHOT_WORLD` variable sets `chronostep.world` beside the mode, and the file name gains the
  world, except `desktop.png` and `mobile.png`, which the finish review looks for by name.
- **README.md**: Checks (`test:themes`, the `test:rules` count), the data shapes (`UserSettings`),
  Structure (`settings/`, `WorldPicker.tsx`, `worlds.ts`, `colorMath.ts`), and in Stack the control
  labels leave JetBrains Mono's list: they take the theme's label face.
- **Draft Release Temp.md** («✨ New Features»: a settings page with a choice of theme that follows
  the account; «🔧 Improvements»: the navigation has a row of its own).
- **PRODUCT.md** Accessibility: «in both themes» → «in every theme»; «Light and dark themes» →
  «Every theme in light and dark».
- The comments of `tests/register-hooks.mjs` and `tests/ts-resolve-hook.mjs` that list the suites
  gain `test:themes`.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Erg's type, slab, sun and per-screen finish | 02 |
| The worlds Fucina and Parsec | 03, 04 |
| The section «Lavoro» of the settings page: the reminder threshold | 07 |
| The section «Lavoro» of the settings page: workday hours | 08 |
| The section «Come parli» of the settings page, the first use of `addToList` | 12 |
| The button «Cattura» in the header's upper row; the seventh nav entry | 10; 16 |
| A choice made in another tab or on another device showing here at once: it arrives at the next reload or sign-in | Not planned: the app has no realtime listeners |
| A world chosen per device rather than per account | Not planned: D18 |

---

`/implementa doc/spec/compagno/01-theme-system.md` · Opus · medium · L · rules, a new collection and
a contract three later specs build on, with a 14-file mechanical sweep that must leave no pixel moved.
