# Themes

How the app's look is chosen, stored and checked, and how to add a theme. The look itself is in
[DESIGN.md](../../DESIGN.md) («Worlds»). In the code a theme is a **world**: «theme» already meant
light or dark there. The interface says «Tema» for the world and «Modalità» for light and dark.

## The two choices

| | Mode | World |
|---|---|---|
| Values | light, dark, or the system's | `verdetto` (the default), `erg` |
| On `<html>` | `data-theme`, always there, already resolved to light or dark | `data-world`, absent for the default |
| Kept | on the device, `chronostep.theme`; nothing stored means the system's | on the account, `userSettings/<uid>`; the device holds a copy (`chronostep.world`) and whose it is (`chronostep.world.owner`) |
| Changed from | the header and `/settings` | `/settings` |

- **Before the first paint** `APPEARANCE_BOOTSTRAP` (`src/lib/worlds.ts`), inlined in the root
  layout, reads the device and stamps both. After that only `useTheme` stamps, and only in answer to
  a choice, a change of the system's mode or a read of the account: never at mount, where React
  still assumes the default and would flash it.
- **The account wins over the device, once per successful read** (`useSettings`). A read that fails
  changes nothing. An account that has chosen nothing keeps the world on screen only if the device
  holds it for that account or for nobody; otherwise it gets the default, not the last person's
  world (`worldAfterRead`). The device's world and whose it is are read from the same place
  (`readDeviceWorld`): tabs share the storage and not the screen, and this tab's world beside the
  owner another tab had just written handed one account's theme to the next (2026-12-30).
- **A choice is on screen at once, then saved.** A refused save keeps the world on the device and
  says so. After a failed read the page speaks of the failure until a save goes through; then, until
  the next read, it knows what the account holds and says where the theme on screen is. The next successful read of
  the account puts the account's back. The demo account's choice stays on the device: no write is
  attempted, and a failed read does not change what its page says of the theme.
- **A world the app does not know** (a newer build wrote it) is ignored, never applied.

## Adding a world

1. Two blocks in `src/app/globals.css`, after the existing worlds: `[data-world="name"]` and
   `[data-world="name"][data-theme="dark"]`, with **no `:root` in front**, or the picker cannot put
   the world on its preview. Each defines every token, `--accent` included, and `color-scheme`.
2. The id in `WORLDS` and an entry in `WORLD_META` (`src/lib/worlds.ts`): name, description, and
   `themeColor`, the hex of `--ground` in each mode. `toHex(parseOklch(...))` of
   `src/lib/colorMath.ts` gives it; the suite prints the right one when it is wrong.
3. `npm run test:themes`. It reads the blocks from the stylesheet and holds: every token present;
   contrast of every text on every surface it can sit on; the distance of the judgement hues from
   each other, from ink and from the accent. It accepts only the two selector shapes above and
   `:root`, so a block written another way is reported as missing.
4. Look at every screen in the new world, light and dark (WORKFLOW.md § 3).

A world's blocks come after every `:root` block, or they change nothing; the suite holds that too.
The type and shape tokens (`--font-display`, `--font-label`, `--verdict-*`, `--label-*`,
`--control-*`) are defined once, on `:root`: a world overrides the ones it wants to change.

## Traps

- **A new custom property can read empty on a running dev server.** If a token reads `""`, stop
  `next dev`, delete `.next/dev` and start again before concluding anything (seen in another
  project, not here).
- **Tailwind scans comments and documents it is pointed at.** Never write a class with a
  placeholder in its value inside `src/`: the scanner emits it and the build fails on every page.
- **Never read a colour with `getComputedStyle`**: it returns `lab()`, not the value written. Read it
  from the stylesheet, as the suite does, or from `WORLD_META` for the browser's own chrome.
- **Do not render `<meta name="theme-color">` from React**, nor through `viewport.themeColor`. React
  writes it after the head's own children, where the bootstrap cannot find it, and on hydration it
  adds a second one beside the one the bootstrap changed. The bootstrap makes the element and
  `useTheme` rewrites it.
- **`bg-ink/40` draws nothing**: slash opacity does not work on these tokens, and nothing says so. The
  dialogs had no backdrop until 2026-12-30 for this. A see-through colour is a token with its own
  alpha (`--scrim`); the suite refuses the other form.
- **`prefers-reduced-motion` gives every property a transition of 0.01ms** (`globals.css`), so a
  script that reads a computed style right after a resize or a change of world reads the old value.
  Wait a frame (2026-12-30: a gap in the header measured 16px instead of 8).
- **The browser does not scroll a link that is only partly in view when it takes focus**, so in the
  header's nav the ring of the last link was cut at 360 and 390. `AppShell` scrolls it in, for
  keyboard focus only: with the mouse the link would leave the pointer in the middle of a click.

## Known limits

- A choice made in another tab or on another device shows at the next reload or sign-in: the app has
  no realtime listeners.
- With no connection the save waits in memory; closing the tab before it lands loses it, and the
  world stays on that device until the account is read again. The page says after twenty seconds that
  the save is not confirmed.
- A choice whose save has not arrived is lost by a reload when the account already had a theme: the
  account's comes back, as at every read.
- Leaving `/settings` while a save is waiting and coming back shows «solo su questo dispositivo»
  until it lands, when the sentence corrects itself; if it is refused meanwhile, that sentence is all
  there is.
- When a save is refused, the error under the themes is right and «Riprova» works, but the sentence
  above can be less than exact: «Non hai ancora scelto un tema» to who had never chosen and picks
  Verdetto; «solo su questo dispositivo» to who picks again the theme the account already has, after
  a failed read and a «Riprova» pressed while the save was waiting. A read that crosses a save never
  changes the theme on screen, even if the save is then refused: the next one does.
- A save still waiting when its account signs out, another signs in and the first comes back may be
  read as already on the account: the count of waiting saves starts again with each account. Read off
  the code, never produced.
- Whether a screen reader announces the line about a save not confirmed was never tried with one.
