/**
 * RootLayout — document shell.
 *
 * Holds the typefaces, the pre-paint appearance (world and mode, src/lib/worlds.ts), and the direction contract that every
 * later edit is audited against.
 */
import "./globals.css";
import type { Metadata } from "next";
import { Literata, JetBrains_Mono, Julius_Sans_One, Saira, Saira_Condensed, Unbounded } from "next/font/google";
import { ReactNode } from "react";
import { APPEARANCE_BOOTSTRAP } from "../lib/worlds";
import Providers from "./providers";

// The human voice. Literata is drawn for extended screen reading, which is what a verdict
// paragraph is, and it holds its colour at 44px without turning into a magazine masthead.
const literata = Literata({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-prose",
});

// The instrument. Every duration, count, date and time set as data is in this face, which is what
// keeps columns of figures comparable down the page. Labels take the world's own face (globals.css).
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

// Erg's inscription face: thin, wide capitals. Not preloaded: the browser fetches the file only
// when a rule that names the face applies, which is when that world is on screen.
// The stylesheet names it "Julius Sans One", the family next/font declares, and does not read the
// variable: Turbopack puts an Arial-based fallback in it even with `adjustFontFallback: false`
// (seen 2026-12-30), and it would stand in for the face ahead of Literata. The variable is on
// <html> all the same, so that the face is used by the layout like Literata and JetBrains Mono: the dev server
// serves its rules without that too, a production build was not tried without it.
const ergDisplay = Julius_Sans_One({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-erg",
});

// Fucina's two faces: a squared technical one for the verdict, its condensed cut for labels and
// controls. Loaded like Erg's and for the same reasons: not preloaded, so the files are fetched only
// with that world on screen, and named in the stylesheet by family ("Saira", "Saira Condensed"),
// never through these variables, which carry the fallback next/font generates.
const fucinaDisplay = Saira({
  subsets: ["latin", "latin-ext"],
  weight: ["600"],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-fucina",
});

const fucinaLabel = Saira_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600"],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-fucina-label",
});

// Parsec's one face: wide and light, for the verdict and a dialog's title and nothing else. Its
// labels stay in JetBrains Mono. Loaded like the faces above and for the same reasons: not
// preloaded, and named in the stylesheet by family ("Unbounded"), never through this variable.
const parsecDisplay = Unbounded({
  weight: ["300", "400"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-parsec",
});

export const metadata: Metadata = {
  title: "ChronoStep",
  description: "Diario operativo: task, step annidati e tempo registrato.",
  icons: { icon: "/favicon.svg" },
};

/**
 * The direction contract, emitted as a real HTML comment.
 *
 * It has to survive the production build to be auditable, and a JSX `{/* … *\/}` comment does not:
 * the compiler strips it, so the contract would exist only in source. Rendering it through
 * dangerouslySetInnerHTML on a hidden element is what puts the actual comment node in the shipped
 * markup, where `grep b28bfbe7 .next` can find it.
 */
const DIRECTION_CONTRACT = `<!--
THESIS: Every screen opens with a conclusion and backs it with prose carrying the numbers inside the
sentence. It refuses the KPI-tile dashboard; a figure stated in the paragraph is never also drawn as
a tile.
OWN-WORLD: Cool near-neutral ground, no cards — fields divided by 1px rules. Literata is the human
voice, JetBrains Mono every figure, status and control label. Colour means judgement only: green on
track, amber wants attention, red behind. The primary action is ink, not a hue.
STORY: Giuseppe opens the app, reads in one sentence how he stands, sees only the next decisions with
their cost in minutes, and takes one.
FIRST VIEWPORT: Dateline, then the verdict at 34-44px with its full stop in the judgement colour,
then one paragraph at 68ch with inline mono figures, then today's work as narrated rows carrying
their cost. The running session is an inverted bar with Stop at the right, in the app chrome ABOVE
the dateline rather than below the paragraph: a session outlives the page it was started from, and a
Stop that only existed on one task's screen stranded the timer when that task was deleted.
FORM: "Verdetto" — direction E of five built and presented on the design canvas, pinned by the user,
so it beats the roll. Seed b28bfbe7.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the
verdict, DESIGN.md, and every shipping raster carrying its provenance
-->`;

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="it" className={`${literata.variable} ${jetbrainsMono.variable} ${ergDisplay.variable} ${fucinaDisplay.variable} ${fucinaLabel.variable} ${parsecDisplay.variable}`} suppressHydrationWarning>
    <head>
      {/*
        Blocking on purpose: reading the stored choice from an effect would paint the default first
        and then swap, and a full-page flash on every load is worse than the few milliseconds this
        costs. It also makes the theme-color <meta>, which is why the layout declares none.
      */}
      <script dangerouslySetInnerHTML={{ __html: APPEARANCE_BOOTSTRAP }} />
    </head>
    <body className="min-h-screen bg-ground text-ink antialiased">
      <div hidden dangerouslySetInnerHTML={{ __html: DIRECTION_CONTRACT }} />
      <Providers>{children}</Providers>
    </body>
  </html>
);

export default RootLayout;
