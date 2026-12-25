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

## 2. Goal and criteria

A person can choose the app's *world* (theme) from a settings page; the choice follows the account
to every device; light/dark/system stays a per-device choice. This spec ships the mechanism, the
picker, and the world **Erg as colours only** — so there are two worlds to choose between and the
whole path can be verified. Erg's costume (type, slab, sun) is spec 02.

| # | Criterion | Proof |
|---|---|---|
| C1 | With nothing chosen, every existing screen is pixel-identical to before, in light and dark, at 1440 and 390 | Before/after pairs of all seven routes × 2 modes × 2 widths: zero differing pixels outside the header's new «Impostazioni» link, counted in one line of the artifact |
| C2 | `/settings` exists, opens with a verdict, and offers «Modalità» (this device) and «Tema» (the account) | Capture at 1440 and 390, both modes; `readSettings` checks in `test:verdicts` |
| C3 | Choosing Erg changes every screen at once, with no reload, and survives a reload with no flash of the previous world | Browser script: click, read `data-world` on `<html>`, reload with a `MutationObserver` installed by `addInitScript` that records the first attribute value seen: it must be `erg` on the first frame |
| C4 | The choice is stored on the account and applied on another device | Script: choose Erg in context A; open context B (fresh storage) with the same account; after sign-in `<html data-world>` is `erg`; read `userSettings/<uid>` from the emulator with the client SDK: `world == "erg"` |
| C5 | Another account cannot read or write that document; the demo account cannot write its own | `test:rules`, pairs of the same shape (§ 6) |
| C6 | The demo account can still choose a world; it is kept on the device only, and the page says so | Script as `admin@example.com`: choose Erg, no write attempted (network log has no `userSettings` write), sentence present |
| C7 | Every text token of every world clears WCAG AA on every surface it can sit on, and the three judgement hues stay apart from each other, from ink and from the accent | `npm run test:themes` (§ 6), red when one token is nudged |
| C8 | The un-chosen mode follows the operating system, live | Script: `emulateMedia({ colorScheme })` flips `data-theme` with no stored preference; with a stored one it does not |
| C9 | A world name the app does not know (written by a newer build, or by hand) is ignored, not applied | Unit check on `readWorld`; script: put `"nope"` in storage and in the document, `data-world` stays absent |
| C10 | If the rules are not deployed yet, the app works: the world comes from the device and only `/settings` says the account could not be read | Script against the emulator with the `userSettings` rule removed from a temporary rules file |
| C11 | No element is both a label and a figure: nothing in `src/` carries `font-mono` together with `uppercase` | Source check in `test:themes` |

What the owner must see in the artifact: the settings page in both modes; Oggi and one task in Erg
(colours only), light and dark; the sentence the demo account reads.

## 3. Decisions

**The owner's** (2026-12-25): D18 the world is saved on the account, the mode per device · D19 the
worlds are Verdetto, Erg, Fucina, Parsec · D21 worlds are our own, with our own names · D38 those
four names · D29 themes come first in the series.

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
  differs from the device's, the account's is applied and written to the device.
- **A5 · The picker lives on a new page, `/settings`** («Impostazioni»), linked from the header's
  right cluster. The six nav links are unchanged. The three-state mode toggle stays in the header
  too: it is the one appearance control used often.
- **A6 · Erg ships here as colours only.** Its costume is spec 02. Until then its picker entry
  reads «Erg» with the description «Sabbia di giorno, notte blu».
- **A7 · The browser chrome colour comes from a hex in the registry**, checked against `--ground`
  by a test, never from `getComputedStyle` (it returns `lab()`, not what was authored).

## 4. The solution

### 4.1 Shared contracts introduced here

Identical in every spec that uses them (index § Contracts): **K1** `WorldId`, `WORLDS`,
`readWorld` · **K2** the token names · **K3** the component classes `cs-verdict`, `cs-label`,
`cs-control` and the `data-cs` hooks · **K4** `UserSettings`, `useSettings()`, the collection
`userSettings`.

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
 * Runs blocking in <head>. Built from WORLDS so the list cannot drift from the registry.
 * It never throws: a browser with site data blocked gets the default world in the OS's mode.
 */
export const APPEARANCE_BOOTSTRAP = `(function(){var d=document.documentElement,m=null,w=null;
try{m=localStorage.getItem(${JSON.stringify(MODE_STORAGE_KEY)});w=localStorage.getItem(${JSON.stringify(WORLD_STORAGE_KEY)})}catch(e){}
var dark=m==="dark"||(m!=="light"&&!!window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);
d.setAttribute("data-theme",dark?"dark":"light");
if(${JSON.stringify(WORLDS.filter((id) => id !== DEFAULT_WORLD))}.indexOf(w)>=0)d.setAttribute("data-world",w);})();`;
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

Delete the `@media (prefers-color-scheme: dark)` block (A2) and rewrite the comment above it: the
un-toggled state still follows the OS, and it is the bootstrap that reads it.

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

Add `accent: "var(--accent)"` to `colors`. Nothing else: the three classes above are plain CSS, and
`font-prose` / `font-mono` keep their meaning (the voice, the figure).

### 4.6 The sweep: labels stop being `font-mono`

One rule decides every one of the 130 `font-mono` uses:

- **It shows a value from the data** — a duration, count, date, time, percentage, numbering gutter,
  `#tag`, e-mail address, the value of a select or a date input, anything with `data-numeric`:
  it **stays `font-mono`**.
- **It is `font-mono text-micro uppercase tracking-wider`**: replace those four classes with
  `cs-label`, keeping colour, weight and spacing classes. This covers section headings, `Field`'s
  label and `StatusChip`.
- **It is uppercase at another size** (`font-mono text-tiny uppercase tracking-wider`, the
  «Leggo i dati…» lines): replace only `font-mono` with `cs-control`. The size and tracking
  utilities stay, and they win over the component class, so nothing moves.
- **It is a word on a control or a way to somewhere** — `Button`, nav links, the wordmark, quiet
  links such as «Tutti i task →» and «Parti dalle tue note →», «Esci», «Riprova», the dateline of
  `Verdict`: replace `font-mono` with `cs-control`, keeping the size class.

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

### 4.7 `src/hooks/useTheme.tsx`

`ThemeProvider` keeps mode and gains the world. Changes:

- `setPreference("system")` no longer removes `data-theme`: it stamps the resolved value. An
  effect re-stamps when the OS changes while the preference is `system`.
- New in the context: `world: WorldId` and `setWorld(next: WorldId)`. `setWorld` writes
  `WORLD_STORAGE_KEY` (removing it for the default), sets or removes `data-world`, and updates
  `<meta name="theme-color">`.
- The first client render assumes `verdetto`, like the server's; the mount effect reads the
  attribute the bootstrap stamped (`readWorld(document.documentElement.getAttribute("data-world"))`).
- `layout.tsx`: the inline script becomes `APPEARANCE_BOOTSTRAP`; `viewport.themeColor` is removed
  and a single `<meta name="theme-color">` is kept in step by the provider from
  `WORLD_META[world].themeColor[resolved]`.

`ThemeToggle.tsx` is unchanged.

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
`AuthProvider` and outside `TaskStoreProvider`.

```ts
export type SettingsStore = {
  /** Empty until the account's document has been read; empty also when it does not exist. */
  settings: Partial<UserSettings>;
  isLoaded: boolean;
  /** Set when the document could not be read. Only the settings page shows it. */
  loadError: string | null;
  /** False for the demo account: its choices stay on the device. */
  canSave: boolean;
  /** Merge-writes the patch. Rejects when the write fails; resolves at once when `canSave` is false. */
  save: (patch: Partial<Omit<UserSettings, "userId" | "updatedAt">>) => Promise<void>;
  retry: () => void;
};
```

- Read with `getDocFromServer(doc(db, "userSettings", uid))`, once per uid and on `retry`.
- What it hands out belongs to the account signed in now: keep the uid the state was read for and
  compare it while rendering with `belongsTo` (`src/lib/aiAccess.ts`), as the task store does.
- `save` uses `setDoc(ref, { userId: uid, ...patch, updatedAt }, { merge: true })`.
- `canSave` is `!isDemoAccount(user.email)` (`src/lib/demoAccount.ts`).
- A child component `WorldSync` applies A4: when `isLoaded` and `isWorldId(settings.world)` and it
  differs from `useTheme().world`, it calls `setWorld`.

### 4.9 `firestore.rules`

```
function validSettings(data) {
  return data.userId == request.auth.uid &&
    (data.get('world', null) == null || (data.world is string && data.world.size() <= 40));
}

// One document per account, named by the uid. The id is the ownership: nobody else's uid can
// match, and a read of a document that does not exist yet is allowed because nothing here
// reads `resource`.
match /userSettings/{uid} {
  allow read: if signedIn() && request.auth.uid == uid;
  allow create, update: if mayWrite() && request.auth.uid == uid &&
                           validSettings(request.resource.data);
  allow delete: if false;
}
```

### 4.10 `/settings`

`src/app/settings/page.tsx` (new, client component, `max-w-4xl`, inside `AppShell`).

- **Verdict** from a new `readSettings` in `src/lib/verdicts.ts`:

```ts
export type SettingsInput = {
  worldName: string;
  mode: "light" | "dark";
  followsSystem: boolean;
  canSave: boolean;
  loadError: boolean;
};

export const readSettings = (input: SettingsInput): Verdict => {
  const modeWord = input.mode === "dark" ? "scuro" : "chiaro";
  const detail: Run[] = [
    text(
      input.canSave
        ? "Il tema è salvato sul tuo account e ti segue su ogni dispositivo. "
        : "Su questo account di prova il tema resta su questo dispositivo. ",
    ),
    text(
      input.followsSystem
        ? "Chiaro o scuro lo decide il sistema, e vale per questo dispositivo."
        : "Chiaro o scuro lo hai scelto tu, e vale per questo dispositivo.",
    ),
  ];
  if (input.loadError) {
    return {
      headline: "Non riesco a leggere le impostazioni del tuo account.",
      sentiment: "bad",
      detail: [text("Quello che vedi sotto è ciò che ricorda questo dispositivo.")],
      isSparse: false,
    };
  }
  return {
    headline: `Stai usando ${input.worldName}, in ${modeWord}.`,
    sentiment: "neutral",
    detail,
    isSparse: false,
  };
};
```

- **Section «Modalità»**, with the hint «questo dispositivo»: the existing `ThemeToggle`, with a
  visible label beside each icon here (Sistema, Chiaro, Scuro).
- **Section «Tema»**, with the hint «il tuo account»: `WorldPicker` (new component). A
  `role="radiogroup"` labelled «Tema»; one `role="radio"` button per entry of `WORLDS`, arrow keys
  move the selection as in a native radio group. Each button holds a preview and two lines: the
  name (`font-prose text-lead`) and the description (`font-prose text-tiny text-ink-muted`).
  The preview is two strips, the light one above the dark one, each a `<span data-world={id}
  data-theme="light|dark">` 2.75rem tall painted `bg-ground`, holding a rule in `line-strong`,
  the letters «Aa» in `ink` and three 8px squares in `good`, `warn`, `bad`. The selected button
  has a 2px `ink` border; the others a 1px `line`. Grid: two columns from 640px, one below.
- Choosing a world calls `setWorld(id)` at once, then `save({ world: id })` through
  `useAsyncAction`; a failed save shows an `ErrorNote` with «Riprova» and **keeps the world on
  screen** (the device has it; the account does not yet).
- `loadError` shows an `ErrorNote` with `retry`.

`AppShell`: in the right cluster, between the mode toggle and the e-mail, a link «Impostazioni»
to `/settings` (`cs-control text-tiny text-ink-muted`, `aria-current="page"` when active).

## 5. Constraints and traps

- **«Never introduce a text colour lighter than `--ink-muted`»** (AGENTS.md). Here it means: a new
  world gets no extra text token; `--accent` never colours a word. The test of C7 is what keeps
  this true for a world nobody has looked at in the other mode.
- **«Colour means judgement, nothing else.»** Here: the picker's three squares are the only place
  judgement hues appear without a judgement, and they are `aria-hidden` swatches inside a preview.
- **The Opaque Token Rule** (DESIGN.md): tokens are whole `oklch()` values; `--shadow-panel` is
  the only place an alpha appears. Do not write `bg-accent/50`.
- **«A page outlives a sign-out»** (AGENTS.md). `SettingsProvider` sits above `AccountBoundary`,
  so it answers for the account itself: state is kept with the uid it was read for.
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
added to `npm test` after `test:verdicts`.

| Check | Mutation that turns it red |
|---|---|
| Every world × mode block in `globals.css` defines every name in K2 | Delete `--accent` from Erg dark |
| `ink`, `ink-muted`, `good`, `warn`, `bad` ≥ 4.5:1 on `ground`, `panel`, `sunken`; `ink` ≥ 4.5:1 on the three fields; `inverse-ink` on `inverse-ground` ≥ 4.5:1; `focus` ≥ 3:1 on `ground` and `panel` | Set Erg light `--warn` to `oklch(0.52 0.096 90)` |
| `okDistance`: good~warn ≥ 15, good~bad ≥ 15, warn~bad ≥ 12; warn, bad, good ≥ 10 from `ink`; warn ≥ 9 from `ink-muted`; when `accent` differs from `ink`, accent ≥ 12 from each judgement hue; each field ≥ 3 from `ground` | Set Erg light `--warn` back to `oklch(0.43 0.10 52)` |
| `WORLD_META[id].themeColor[mode]` equals `toHex(parseOklch(--ground))` | Change one hex digit |
| `APPEARANCE_BOOTSTRAP` run in `node:vm` with fake `document`, `localStorage`, `matchMedia`: stored dark → `dark`; nothing stored + OS dark → `dark`; stored light + OS dark → `light`; stored `erg` → `data-world="erg"`; stored `nope` → no attribute; `localStorage` that throws → `light`, no throw | Replace `>=0` with `>0` in the script |
| `readWorld("nope")`, `readWorld(null)`, `readWorld(7)` are `verdetto` | Make `isWorldId` return true |
| No `className` in `src/**/*.tsx` holds both `font-mono` and `uppercase`; `controls.tsx`'s `Button` holds `cs-control` | Put `font-mono` back on `Field`'s label |
| `contrastRatio` of black on white is 21 (± 0.01); `toHex` of `oklch(1 0 0)` is `#ffffff` | Drop the `+ 0.05` |

The block reader lives in the test file: it walks the rules of `globals.css`, splits each selector
list on commas, and accepts a selector that matches `^(?::root|\[data-world="([a-z]+)"\])(\[data-theme="dark"\])?$`
(`:root` counting as `verdetto`); declarations of the same world and mode merge.

`test:verdicts`: `readSettings` — the headline names world and mode; the demo sentence appears only
when `canSave` is false; a load error outranks everything and is `bad`. Mutation: swap the two
branches of `canSave`.

`test:rules` gains the checks below; CLAUDE.md takes the count the suite prints:

| Check | Mutation |
|---|---|
| alice creates and updates `userSettings/alice` | Remove the `match` block |
| alice reads `userSettings/alice` before it exists | Reference `resource.data` in `read` |
| bob cannot read `userSettings/alice` | `allow read: if signedIn()` |
| bob cannot write `userSettings/alice`, even with `userId: "bob"` | Drop `request.auth.uid == uid` from the write |
| alice cannot write `userSettings/alice` with `userId: "bob"`, nor with a `world` of 41 characters | Empty `validSettings` |
| the demo account cannot write its own document, and can read it | Replace `mayWrite()` with `signedIn()` |

## 7. Verification

Server, identities and seed as in WORKFLOW.md § 3. Captures: `cattura.mjs`, clock fixed after
seeding, locale `it-IT`, zone `Europe/Rome`.

**Before** (on `0e5b4a2`): `/`, `/tasks`, `/tasks/preventivo-rossi`, `/timeline`, `/report`,
`/insights`, `/capture` × light, dark × 1440, 390 — 28 captures; the sign-in wall × 2 modes × 1440.

**After**: the same 30, which must be identical except the header (C1); plus `/settings` × 2 modes
× 2 widths in Verdetto; `/`, `/tasks/preventivo-rossi`, `/settings` in Erg × 2 modes × 1440 and
`/` in Erg × 2 modes × 390.

| Phase | Expected |
|---|---|
| A | The 30 pairs differ only by «Impostazioni» in the header. A task is created, a step's status changed, a Cattura proposal refused with the fake key: all as before |
| B | `<html>` carries `data-theme` on first paint with no stored preference; Erg chosen → `data-world="erg"` |
| C | C3, C4, C8, C9; choosing Verdetto again removes the attribute and the storage key; the account's document then holds `world: "verdetto"` |
| D | With the client SDK under the test user: `setDoc` of a 41-character world is refused; `getDocFromServer` of another uid's document is refused |
| E | C5, C6 |
| F | Look: the settings page and the Erg captures, overflow probe at 390. Use: arrow keys move between the worlds and the focus ring is visible in Erg dark; a save made with the emulator stopped shows the error and keeps the world. Read: the page's sentences listed with what each claims; an agent that has not read this spec says what «il tuo account» and «questo dispositivo» mean to it |
| G | Emulators and `next dev` stopped by PID; the temporary rules file of C10 removed; `firebase.json` as before |

Impact on who uses the app: none until a world is chosen. One new link in the header.

Owner's step, named: **`firebase deploy --only firestore:rules`** (a secret of the owner's, the
Firebase login). Nothing else in this spec is the owner's.

## 8. Rollout

1. The owner deploys the rules **before** the merge: the new code reads a collection the old rules
   refuse. C10 is what makes the order safe rather than required: with the old rules the app works
   and only `/settings` shows the read error.
2. Merge into `main` on «ok, unisci»; Vercel deploys.
3. Measure on the live site: the sign-in wall renders; after sign-in `/settings` shows no read
   error; choosing Erg and reloading keeps Erg. Probe the deny rule with a second account using an
   `update` of `updatedAt` alone, repeated until the answer is stable (AGENTS.md → Tooling traps).

## 9. Documentation

- **DESIGN.md**: a new section «Worlds» after «Overview»: the two attributes, the token contract
  K2, the three component classes K3 and the label/figure rule of 4.6, `--accent` («identity, never
  a word»). The Two Registers Rule gains one sentence: *a control label takes the world's label
  face; a figure is always JetBrains Mono*. The front-matter colours stay Verdetto's. «Do ship both
  themes» is rewritten: a new token needs a value in every world block, and `test:themes` says so.
- **`doc/guide/temi.md`** (new): how to add a world (blocks, registry entry, `themeColor` from
  `toHex`, the suite), the selector shapes the suite reads, and the two traps of § 5 that are about
  tooling.
- **AGENTS.md**: Code organization gains `settings/page.tsx`, `useSettings`, `worlds`,
  `colorMath`; Rules that are easy to break gains «Never set a label in `font-mono`» with the
  three-way rule; Data model gains `userSettings`.
- **CLAUDE.md**: Main modules, Tests (`test:themes`, the new `test:rules` count), «Latest».
- **WORKFLOW.md § 3**: «Two themes» becomes two lines: the mode key as today, and the world key
  `chronostep.world`; a change that touches colour is captured in both modes **of every world**.
  `npm test` order gains `test:themes`.
- **`scripts/screenshots.mjs`**: a `SCREENSHOT_WORLD` variable that sets `chronostep.world` beside
  the mode, and the file name gains the world.
- **README.md**, **Draft Release Temp.md** («✨ New Features»: a settings page with a choice of
  theme that follows the account).
- **PRODUCT.md** Accessibility: «Light and dark themes» → «Every theme in light and dark».

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Erg's type, slab, sun and per-screen finish | 02 |
| The worlds Fucina and Parsec | 03, 04 |
| Workday hours and the reminder threshold on the settings page | 08 |
| The vocabulary section of the settings page | 12 |
| A world chosen per device rather than per account | Not planned: D18 |

---

`/implementa doc/spec/compagno/01-theme-system.md` · Opus · medium · L · rules, a new collection and
a contract three later specs build on, with a 14-file mechanical sweep that must leave no pixel moved.
