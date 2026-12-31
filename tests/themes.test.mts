/**
 * Theme verification: every world, light and dark, read from the stylesheet itself.
 *
 * Run with: npm run test:themes
 *
 * A world is easy to get wrong where nobody looks: one mode of one world, one surface, one hue
 * that a colour-blind reader cannot tell from the next. So the figures here are computed from
 * `globals.css` as it ships. The suite also holds what a costume may and may not set, the
 * pre-paint script, the reading of a stored choice, and the rule that a label and a figure are
 * never the same class.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { contrastRatio, okDistance, parseOklch, toHex, type Oklch } from "../src/lib/colorMath.ts";
import {
  APPEARANCE_BOOTSTRAP,
  WORLDS,
  WORLD_META,
  readDeviceWorld,
  readWorld,
  whereWorldIsKept,
  worldAfterRead,
  type WorldId,
} from "../src/lib/worlds.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: (error as Error).message.split("\n").slice(0, 3).join(" ") });
  }
};

// ── Il foglio di stile ───────────────────────────────────────────────────────

type Mode = "light" | "dark";
const MODES: Mode[] = ["light", "dark"];

const TOKENS = [
  "ground", "panel", "sunken", "line", "line-strong", "ink", "ink-muted",
  "good", "good-field", "warn", "warn-field", "bad", "bad-field",
  "inverse-ground", "inverse-ink", "focus", "accent", "shadow-panel", "scrim",
];

/** The selectors a token block may have. `:root` is the default world under another name. */
const BLOCK_SELECTOR = /^(?::root|\[data-world="([a-z]+)"\])(\[data-theme="dark"\])?$/;

const readBlocks = (css: string): Map<string, Map<string, string>> => {
  const blocks = new Map<string, Map<string, string>>();
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, selectors, body] of bare.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    for (const selector of selectors.split(",")) {
      const match = BLOCK_SELECTOR.exec(selector.trim());
      if (!match) continue;
      const key = `${match[1] ?? "verdetto"} ${match[2] ? "dark" : "light"}`;
      const block = blocks.get(key) ?? new Map<string, string>();
      for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) block.set(name, value.trim());
      blocks.set(key, block);
    }
  }
  return blocks;
};

const blocks = readBlocks(readFileSync(join(repoRoot, "src/app/globals.css"), "utf8"));

const colorOf = (world: WorldId, mode: Mode, name: string): Oklch => {
  const value = blocks.get(`${world} ${mode}`)?.get(name);
  const color = value ? parseOklch(value) : null;
  assert.ok(color, `${world} ${mode}: --${name} manca o non è oklch()`);
  return color;
};

const everyLook = (run: (world: WorldId, mode: Mode, color: (name: string) => Oklch) => void) => {
  for (const world of WORLDS) for (const mode of MODES) run(world, mode, (name) => colorOf(world, mode, name));
};

check("ogni tema definisce tutti i token, in chiaro e in scuro", () => {
  for (const world of WORLDS) {
    for (const mode of MODES) {
      const block = blocks.get(`${world} ${mode}`);
      assert.ok(block, `${world} ${mode}: il blocco non c'è`);
      const missing = TOKENS.filter((token) => !block.has(token));
      assert.deepEqual(missing, [], `${world} ${mode}: mancano ${missing.join(", ")}`);
    }
  }
});

check("il foglio di stile non ha temi che il registro non conosce", () => {
  const inSheet = new Set([...blocks.keys()].map((key) => key.split(" ")[0]));
  assert.deepEqual([...inSheet].sort(), [...WORLDS].sort());
});

check("i blocchi dei temi stanno dopo ogni blocco :root, o non cambierebbero niente", () => {
  const bare = readFileSync(join(repoRoot, "src/app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const lastRoot = [...bare.matchAll(/^[ \t]*:root[^{]*\{/gm)].at(-1)?.index ?? -1;
  const firstWorld = [...bare.matchAll(/^[ \t]*\[data-world="(?!verdetto)[^{]*\{/gm)][0]?.index ?? -1;
  assert.ok(lastRoot >= 0 && firstWorld > lastRoot, `:root a ${lastRoot}, primo tema a ${firstWorld}`);
});

check("ogni testo passa WCAG AA su ogni superficie dove può stare", () => {
  const TEXT = ["ink", "ink-muted", "good", "warn", "bad"];
  const pairs: Array<[string, string, number]> = [
    ...TEXT.flatMap((text) =>
      ["ground", "panel", "sunken"].map((surface): [string, string, number] => [text, surface, 4.5]),
    ),
    ...["good-field", "warn-field", "bad-field"].map((field): [string, string, number] => ["ink", field, 4.5]),
    ["ink-muted", "warn-field", 4.5],
    ["ink-muted", "bad-field", 4.5],
    ["bad", "bad-field", 4.5],
    ["inverse-ink", "inverse-ground", 4.5],
    ["focus", "ground", 3],
    ["focus", "panel", 3],
  ];
  everyLook((world, mode, color) => {
    for (const [text, surface, least] of pairs) {
      const ratio = contrastRatio(color(text), color(surface));
      assert.ok(ratio >= least, `${world} ${mode}: ${text} su ${surface} è ${ratio.toFixed(2)}, serve ${least}`);
    }
  });
});

check("le tinte del giudizio restano distinte fra loro, dall'inchiostro e dall'identità", () => {
  const pairs: Array<[string, string, number]> = [
    ["good", "warn", 15],
    ["good", "bad", 15],
    ["warn", "bad", 12],
    ["good", "ink", 10],
    ["warn", "ink", 10],
    ["bad", "ink", 10],
    ["warn", "ink-muted", 9],
    ["good-field", "ground", 3],
    ["warn-field", "ground", 3],
    ["bad-field", "ground", 3],
  ];
  everyLook((world, mode, color) => {
    const own = okDistance(color("accent"), color("ink")) > 0;
    const accents = own
      ? ["good", "warn", "bad"].map((hue): [string, string, number] => ["accent", hue, 12])
      : [];
    for (const [a, b, least] of [...pairs, ...accents]) {
      const distance = okDistance(color(a), color(b));
      assert.ok(distance >= least, `${world} ${mode}: ${a} e ${b} distano ${distance.toFixed(1)}, serve ${least}`);
    }
  });
});

check("il colore dato al browser è quello dello sfondo", () => {
  everyLook((world, mode, color) => {
    const right = toHex(color("ground"));
    assert.equal(WORLD_META[world].themeColor[mode], right, `${world} ${mode}: --ground è ${right}`);
  });
});

check("la matematica dei colori: nero su bianco è 21, il bianco è #ffffff", () => {
  const ratio = contrastRatio({ l: 0, c: 0, h: 0 }, { l: 1, c: 0, h: 0 });
  assert.ok(Math.abs(ratio - 21) <= 0.01, `nero su bianco è ${ratio}`);
  assert.equal(toHex({ l: 1, c: 0, h: 0 }), "#ffffff");
});

// ── Il costume ───────────────────────────────────────────────────────────────

type Rule = { selectors: string[]; media: string; supports: string; declarations: Map<string, string> };

/**
 * Every style rule of the sheet with the `@media` and the `@supports` it sits in ("" outside any).
 * `readBlocks` above flattens the queries away, which is right for colours and wrong for a token
 * that may only be set at one width.
 */
const readRules = (css: string): Rule[] => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: Rule[] = [];
  const open: string[] = [];
  let prelude = "";
  for (let index = 0; index < bare.length; index += 1) {
    const char = bare[index];
    if (char === "{") {
      const head = prelude.trim();
      prelude = "";
      if (head.startsWith("@")) {
        open.push(head);
        continue;
      }
      const end = bare.indexOf("}", index);
      const declarations = new Map<string, string>();
      // Split on the semicolon: the last declaration of a rule may come without one.
      for (const declaration of bare.slice(index + 1, end).split(";")) {
        const colon = declaration.indexOf(":");
        if (colon > 0) declarations.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim());
      }
      rules.push({
        selectors: head.split(",").map((selector) => selector.trim().replace(/\s+/g, " ")),
        media: open.filter((rule) => rule.startsWith("@media")).join(" and "),
        supports: open.filter((rule) => rule.startsWith("@supports")).join(" and "),
        declarations,
      });
      index = end;
    } else if (char === "}") {
      open.pop();
      prelude = "";
    } else if (char === ";") {
      prelude = "";
    } else {
      prelude += char;
    }
  }
  return rules;
};

const rules = readRules(readFileSync(join(repoRoot, "src/app/globals.css"), "utf8"));
const TYPE_TOKEN = /^(font-display|font-label|verdict-[\w-]+|label-[\w-]+|control-[\w-]+)$/;
const typeTokensOf = (selector: string, media: string) =>
  rules
    .filter((rule) => rule.media === media && rule.selectors.includes(selector))
    .flatMap((rule) => [...rule.declarations.keys()])
    .filter((name) => name.startsWith("--") && TYPE_TOKEN.test(name.slice(2)))
    .map((name) => name.slice(2))
    .sort();
/** The rules a costume adds: every rule of a world that is not the default one. */
const costumeRules = rules.filter((rule) =>
  rule.selectors.some((selector) => /\[data-world="(?!verdetto)[a-z]+"\]/.test(selector)),
);

check("il costume di Erg cambia i caratteri una volta sola, e mai con la modalità", () => {
  assert.ok(rules.length > 40, `ho letto solo ${rules.length} regole`);
  assert.deepEqual(typeTokensOf('[data-world="erg"]', ""), [
    "control-tracking", "control-transform", "font-display", "font-label", "label-size", "label-tracking",
    "verdict-leading", "verdict-leading-lg", "verdict-measure", "verdict-size", "verdict-size-lg",
    "verdict-tracking", "verdict-tracking-lg", "verdict-transform", "verdict-weight",
  ]);
  assert.deepEqual(typeTokensOf('[data-world="erg"]', "@media (min-width: 640px)"), [
    "verdict-leading", "verdict-size",
  ]);
  // Below 640px the labels shrink and the controls lose their tracking; the verdict is not touched.
  assert.deepEqual(typeTokensOf('[data-world="erg"]', "@media (max-width: 39.99rem)"), [
    "control-tracking", "label-size", "label-tracking",
  ]);
  // Below 768px the header's controls lose their tracking, and nothing else of the type changes there.
  const header = rules
    .filter((rule) => rule.media === "@media (max-width: 47.99rem)" && rule.selectors.includes('[data-world="erg"] [data-cs="header"]'))
    .flatMap((rule) => [...rule.declarations.keys()])
    .filter((name) => name.startsWith("--") && TYPE_TOKEN.test(name.slice(2)));
  assert.deepEqual(header, ["--control-tracking"]);
  // And nowhere else: every rule of Erg that sets a type token is one of the four named here.
  const places = rules
    .filter((rule) => rule.selectors.some((selector) => selector.startsWith('[data-world="erg"]')))
    .filter((rule) => [...rule.declarations.keys()].some((name) => name.startsWith("--") && TYPE_TOKEN.test(name.slice(2))))
    .map((rule) => `${rule.media || "always"} · ${rule.selectors.join(", ")}`)
    .sort();
  assert.deepEqual(places, [
    '@media (max-width: 39.99rem) · [data-world="erg"]',
    '@media (max-width: 47.99rem) · [data-world="erg"] [data-cs="header"]',
    '@media (min-width: 640px) · [data-world="erg"]',
    'always · [data-world="erg"]',
  ]);
  // The capitals are the costume: a block that sets the tokens to nothing would pass the lists above.
  const base = rules.find((rule) => rule.media === "" && rule.selectors.includes('[data-world="erg"]') && rule.declarations.has("--verdict-transform"));
  assert.equal(base?.declarations.get("--verdict-transform"), "uppercase");
  assert.equal(base?.declarations.get("--control-transform"), "uppercase");
  const inDark = rules
    .filter((rule) => rule.selectors.some((selector) => selector.includes('[data-theme="dark"]')))
    .flatMap((rule) => [...rule.declarations.keys()])
    .filter((name) => name.startsWith("--") && TYPE_TOKEN.test(name.slice(2)));
  assert.deepEqual(inDark, [], "un blocco scuro definisce un token dei caratteri");
});

/** The face a costume names for each token, and the variable of the import that loads it. */
const COSTUME_FACES: Array<{ world: WorldId; token: string; variable: string; family: string }> = [
  { world: "erg", token: "--font-display", variable: "--font-erg", family: "Julius Sans One" },
  { world: "erg", token: "--font-label", variable: "--font-erg", family: "Julius Sans One" },
  { world: "fucina", token: "--font-display", variable: "--font-fucina", family: "Saira" },
  { world: "fucina", token: "--font-label", variable: "--font-fucina-label", family: "Saira Condensed" },
  { world: "parsec", token: "--font-display", variable: "--font-parsec", family: "Unbounded" },
];

check("il carattere che un costume nomina è quello che il layout carica", () => {
  const layout = readFileSync(join(repoRoot, "src/app/layout.tsx"), "utf8");
  for (const { world, token, variable, family } of COSTUME_FACES) {
    // next/font/google declares the family under Google's own name: the import with spaces for underscores.
    const loaded = [...layout.matchAll(new RegExp(`=\\s*([A-Z]\\w+)\\(\\{[^}]*variable:\\s*"${variable}"`, "g"))].map(([, name]) => name.replace(/_/g, " "));
    assert.deepEqual(loaded, [family], `${world}: ${variable}`);
    const block = rules.find((rule) => rule.media === "" && rule.selectors.includes(`[data-world="${world}"]`) && rule.declarations.has(token));
    const value = block?.declarations.get(token) ?? "";
    assert.ok(value.startsWith(`"${family}", var(--font-`), `${world}: ${token} è ${value}`);
    // The variable carries a fallback that next/font generates; it would come before the faces named here.
    assert.doesNotMatch(value, new RegExp(`var\\(${variable}\\)`), `${world}: ${token} legge ${variable}`);
  }
});

check("nessuna regola di un costume colora una parola con l'identità", () => {
  assert.ok(costumeRules.length > 10, `ho trovato solo ${costumeRules.length} regole di costume`);
  const wrong = costumeRules.filter((rule) => /var\(--accent\)/.test(rule.declarations.get("color") ?? ""));
  assert.deepEqual(wrong.map((rule) => rule.selectors.join(", ")), []);
});

// Erg's alone, and from a list: Erg dresses the type and leaves every colour to its tokens. A world
// that re-maps tokens inside a surface of its own, or gives an ornament a colour, is not held here.
check("Erg non dà nessun colore alle parole: né color, né un token ridefinito su un pezzo, né un tratto colorato", () => {
  const COLOUR_TOKEN = /^--(ground|panel|sunken|line|line-strong|ink|ink-muted|accent|focus|good|warn|bad|good-field|warn-field|bad-field|inverse-ground|inverse-ink|scrim)$/;
  const wrong: string[] = [];
  const ergRules = rules.filter((rule) => rule.selectors.some((selector) => selector.startsWith('[data-world="erg"]')));
  assert.ok(ergRules.length > 10, `ho trovato solo ${ergRules.length} regole di Erg`);
  for (const rule of ergRules) {
    const where = `${rule.media ? rule.media + " " : ""}${rule.selectors.join(", ")}`;
    // The colour blocks are the bare world selector, with or without the mode; anything longer is a rule on a piece.
    const onAPiece = rule.selectors.some((selector) => !/^\[data-world="erg"\](?:\[data-theme="dark"\])?$/.test(selector));
    for (const [name, value] of rule.declarations) {
      if (["color", "-webkit-text-fill-color", "-webkit-text-stroke-color", "text-shadow", "text-decoration-color"].includes(name)) wrong.push(`${where} { ${name} }`);
      if (onAPiece && COLOUR_TOKEN.test(name)) wrong.push(`${where} { ${name} }`);
      if (name === "-webkit-text-stroke" && value !== "0" && !/^\S+\s+currentcolor$/i.test(value)) wrong.push(`${where} { ${name}: ${value} }`);
    }
  }
  assert.deepEqual(wrong, []);
});

// AGENTS.md, «the person's own words»: the two rules every costume leans on, and the stroke that follows them.
check("le parole della persona e le cifre dentro un'etichetta o un comando tengono la loro scrittura", () => {
  const own = ":where(.cs-label, .cs-control) :where(.font-prose, .font-mono, [data-numeric])";
  const data = ":where(.cs-label, .cs-control) :where(.font-mono, [data-numeric])";
  // `readRules` splits a selector list on its commas, also those inside `:where()`: compare the list joined back.
  const whole = (rule: Rule) => rule.selectors.join(", ");
  const find = (selector: string, media = "") => rules.find((rule) => rule.media === media && whole(rule) === selector);
  assert.equal(find(own)?.declarations.get("text-transform"), "none", "manca la regola che toglie le maiuscole");
  assert.equal(find(data)?.declarations.get("letter-spacing"), "0", "manca la regola che toglie la spaziatura");
  // A stroke given to labels and controls is taken back from the words inside them, in the same media.
  // The two rules weigh nothing, so a costume could outrank them: no costume rule names the registers.
  const OWN = /\.font-prose|\.font-mono|\[data-numeric\]|(?:^|[\s>+~(,])time\b/;
  const reaching = costumeRules
    .filter((rule) => OWN.test(whole(rule)))
    .flatMap((rule) =>
      [...rule.declarations]
        .filter(([name, value]) => ["text-transform", "letter-spacing", "font-family", "font-variant", "font-variant-caps"].includes(name) || (name === "-webkit-text-stroke" && value !== "0"))
        .map(([name]) => `${whole(rule)} { ${name} }`),
    );
  assert.deepEqual(reaching, []);
  // A stroke on labels or controls, however they are selected, is taken back from the words inside them.
  const strokes = costumeRules.filter((rule) => rule.declarations.has("-webkit-text-stroke") && /\.cs-label|\.cs-control/.test(whole(rule)) && !OWN.test(whole(rule)));
  assert.ok(strokes.length >= 1, "non ho trovato il tratto delle etichette");
  for (const stroke of strokes) {
    assert.ok(whole(stroke).endsWith(":where(.cs-label, .cs-control)"), `${whole(stroke)}: un tratto sulle etichette si scrive con :where(.cs-label, .cs-control), così ha la regola che lo toglie`);
    const back = find(`${whole(stroke)} :where(.font-prose, .font-mono, [data-numeric])`, stroke.media);
    assert.equal(back?.declarations.get("-webkit-text-stroke"), "0", `${whole(stroke)}: il tratto non è tolto alle parole della persona`);
  }
});

// The worlds whose ornament is painted behind the whole page: Erg's sun, Parsec's orbits. A world
// that keeps its ornament inside the verdict block wants the opposite, and isolates it (Fucina).
for (const world of ["erg", "parsec"]) check(`il verdetto di ${world} non diventa un contesto a sé: l'ornamento coprirebbe la pagina`, () => {
  const through = new RegExp(`^\\[data-world="${world}"\\].*\\[data-cs="verdict"\\]`);
  const onVerdict = costumeRules.filter((rule) =>
    // The block itself and whatever is selected through it (`main:has(> …)`, a list inside `:is()`), not its
    // pseudo-elements. The list is joined back: `readRules` splits it on its commas.
    ((selector) => through.test(selector) && !/::(?:before|after)$/.test(selector))(rule.selectors.join(", ")),
  );
  assert.ok(onVerdict.length >= 3, `ho trovato solo ${onVerdict.length} regole sul verdetto`);
  const wrong = onVerdict.flatMap((rule) =>
    [...rule.declarations]
      .filter(
        ([property, value]) =>
          ["isolation", "transform", "translate", "scale", "rotate", "perspective", "clip-path", "z-index", "filter", "backdrop-filter", "opacity", "contain", "container-type", "will-change", "mix-blend-mode", "animation", "animation-name"].includes(property) ||
          property.startsWith("mask") ||
          (property === "position" && /sticky|fixed/.test(value)),
      )
      .map(([property]) => `${rule.selectors.join(", ")} { ${property} }`),
  );
  assert.deepEqual(wrong, []);
  // The same from the markup: a utility on the block itself would do what the stylesheet is kept from doing.
  const markup = readFileSync(join(repoRoot, "src/components/Verdict.tsx"), "utf8");
  const classes = /<section data-cs="verdict"[^>]*className="([^"]*)"/.exec(markup)?.[1];
  assert.ok(classes !== undefined, "non trovo il blocco del verdetto in Verdict.tsx");
  // Border and spacing only, with no variant: anything else is looked at before it is let in here.
  const strangers = (classes ?? "").split(/\s+/).filter((name) => !/^(?:border(?:-[a-z0-9-]+)?|[pm][trblxy]?-[a-z0-9.]+)$/.test(name));
  assert.deepEqual(strangers, []);
});

// ── I token privati di un mondo ──────────────────────────────────────────────

/**
 * What a world's own tokens must hold, beside the world's entry: a contrast for a text or a mark on
 * a surface, a distance (OKLab×100) for two colours a reader must tell apart. Read in both modes.
 */
const PRIVATE_PAIRS: Partial<Record<WorldId, Array<[string, string, "contrast" | "distance", number]>>> = {
  fucina: [
    ["armour-ink", "armour", "contrast", 4.5],
    ["armour-muted", "armour", "contrast", 4.5],
    ["armour-ink", "armour-sunken", "contrast", 4.5],
    ["armour-muted", "armour-sunken", "contrast", 4.5],
    // The primary plate under the pointer.
    ["armour-ink", "armour-line", "contrast", 4.5],
    // The seam, the edge of a plate, the focus ring inside the header.
    ["gold", "armour", "contrast", 3],
    // The armour is a surface and the judgement red is a word: nobody may take one for the other.
    ["armour", "bad", "distance", 12],
    ["gold", "warn", "distance", 8],
  ],
};

check("i token privati di un tema tengono i loro contrasti e le loro distanze", () => {
  let held = 0;
  for (const world of WORLDS) {
    for (const [a, b, kind, least] of PRIVATE_PAIRS[world] ?? []) {
      for (const mode of MODES) {
        const first = colorOf(world, mode, a);
        const second = colorOf(world, mode, b);
        const measure = kind === "contrast" ? contrastRatio(first, second) : okDistance(first, second);
        assert.ok(measure >= least, `${world} ${mode}: ${a} e ${b}, ${kind} ${measure.toFixed(2)}, serve ${least}`);
        held += 1;
      }
    }
  }
  assert.ok(held >= 16, `ho misurato solo ${held} coppie`);
});

/**
 * The names a world declares for itself alone, shapes included: `PRIVATE_PAIRS` holds only what can
 * be measured. Written by hand: a new private name is added here. The check reads the stylesheet
 * only, and only `var(--name)` with nothing after the name.
 */
const PRIVATE_TOKENS: Partial<Record<WorldId, string[]>> = {
  fucina: ["armour", "armour-ink", "armour-muted", "armour-line", "armour-sunken", "gold", "chamfer", "notch", "edge"],
  parsec: ["radius-control", "radius-field", "radius-panel", "ring-gap"],
};

/** A rule's selectors as written: `readRules` splits the list on every comma, also those inside `:is()`. */
const wholeSelectors = (rule: Rule): string[] => {
  const whole: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of rule.selectors.join(", ")) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      whole.push(current.trim());
      current = "";
    } else current += char;
  }
  return [...whole, current.trim()];
};

check("i token privati di un tema sono suoi soltanto: nessun altro li definisce, nessun altro li legge", () => {
  for (const world of WORLDS) {
    const names = PRIVATE_TOKENS[world] ?? [];
    const measured = (PRIVATE_PAIRS[world] ?? []).flatMap(([a, b]) => [a, b]).filter((name) => !TOKENS.includes(name));
    assert.deepEqual(measured.filter((name) => !names.includes(name)), [], `${world}: una coppia misura un token che l'elenco non ha`);
    if (names.length === 0) continue;
    const own = `[data-world="${world}"]`;
    const defined = rules.filter((rule) => names.some((name) => rule.declarations.has(`--${name}`)));
    assert.ok(defined.length >= 2, `${world}: non trovo dove definisce i suoi token`);
    const reads = new RegExp(`var\\(--(?:${names.join("|")})\\)`);
    const read = rules.filter((rule) => [...rule.declarations.values()].some((value) => reads.test(value)));
    assert.ok(read.length >= 5, `${world}: ho trovato solo ${read.length} regole che leggono i suoi token`);
    const strangers = [...defined, ...read]
      .flatMap((rule) => wholeSelectors(rule))
      .filter((selector) => !selector.startsWith(own));
    assert.deepEqual([...new Set(strangers)], [], `i token di ${world} fuori dalle sue regole`);
  }
});

// On the property's name, not on a substring: `background-color: var(--armour)` is the armour's job.
check("la corazza non è mai il colore di una parola, il rosso del giudizio mai un fondo", () => {
  assert.ok(rules.some((rule) => rule.declarations.get("background-color") === "var(--armour)"), "non trovo la corazza nel foglio");
  const wrong = rules.flatMap((rule) =>
    [...rule.declarations]
      .filter(([property, value]) => (property === "color" && /var\(--armour\)/.test(value)) || (property === "background-color" && /var\(--bad\)/.test(value)))
      .map(([property, value]) => `${rule.selectors.join(", ")} { ${property}: ${value} }`),
  );
  assert.deepEqual(wrong, []);
});

/** The last compound of a selector: what the rule's declarations land on. */
const lastCompound = (selector: string) => selector.split(/[\s>+~]+/).at(-1) ?? "";

// A clip on a control clips its focus ring: a cut corner is drawn by a pseudo-element.
check("nessun bottone è ritagliato: lo smusso sta su uno pseudo-elemento", () => {
  const onButton = rules.filter((rule) => rule.selectors.some((selector) => lastCompound(selector).includes('[data-cs="button"]')));
  assert.ok(onButton.length >= 8, `ho trovato solo ${onButton.length} regole sui bottoni`);
  assert.ok(onButton.some((rule) => rule.declarations.has("clip-path")), "non trovo lo smusso: la prova non guarda niente");
  const wrong = onButton
    .filter((rule) => rule.declarations.has("clip-path"))
    .flatMap((rule) => rule.selectors.filter((selector) => lastCompound(selector).includes('[data-cs="button"]') && !/::(?:before|after)$/.test(selector)));
  assert.deepEqual(wrong, []);
});

// A drawing is in the markup wherever WorldOrnament is rendered: its rules say where it may show.
check("lo strumento di Fucina si mostra solo nel verdetto di Oggi", () => {
  const naming = rules.flatMap((rule) => rule.selectors).filter((selector) => selector.includes('[data-ornament="gauge"]'));
  assert.ok(naming.length >= 2, `ho trovato solo ${naming.length} selettori dello strumento`);
  assert.deepEqual(naming.filter((selector) => !selector.includes('[data-cs="verdict"][data-size="large"]')), []);
  const hidden = rules.find((rule) => rule.selectors.includes(".cs-ornament"));
  assert.equal(hidden?.declarations.get("display"), "none", "manca la regola che nasconde ogni ornamento");
  // A rule that shows an ornament without naming which one would show them all, wherever they are.
  const showing = rules
    .filter((rule) => rule.declarations.has("display") && rule.declarations.get("display") !== "none")
    .flatMap((rule) => rule.selectors)
    .filter((selector) => /\.cs-ornament|\[data-ornament/.test(selector));
  assert.deepEqual(showing.filter((selector) => !/\[data-ornament="[a-z-]+"\]/.test(selector)), []);
});

// ── Parsec ───────────────────────────────────────────────────────────────────

const parsecRules = rules.filter((rule) => rule.selectors.some((selector) => selector.startsWith('[data-world="parsec"]')));

// A glow is a shadow with a blur radius, a filter, or something that pulses: this world refuses all three.
check("in Parsec niente brilla e niente si muove: nessuna sfocatura, nessuna animazione, ombre senza raggio", () => {
  assert.ok(parsecRules.length > 20, `ho trovato solo ${parsecRules.length} regole di Parsec`);
  const wrong: string[] = [];
  let rings = 0;
  for (const rule of parsecRules) {
    for (const [property, value] of rule.declarations) {
      const where = `${rule.selectors.join(", ")} { ${property}: ${value} }`;
      if (/blur\(|drop-shadow\(/.test(value)) wrong.push(where);
      if (/^(?:animation|transition)(?:-|$)/.test(property) || property === "text-shadow") wrong.push(where);
      if (property === "box-shadow" && value !== "none") {
        rings += 1;
        // Each layer is a ring: no offset, no blur, a spread, a colour.
        const layers = value.split(/,(?![^(]*\))/).map((layer) => layer.trim());
        if (!layers.every((layer) => /^0 0 0 \d+(?:\.\d+)?px \S.*$/.test(layer))) wrong.push(where);
      }
    }
  }
  assert.ok(rings >= 2, `ho trovato solo ${rings} anelli: la prova non guarda niente`);
  assert.deepEqual(wrong, []);
});

// A star behind a line of text reads as punctuation: each is placed from the middle of the page,
// beyond half the 72rem column.
check("le stelle di Parsec stanno solo ai lati della colonna", () => {
  const sky = parsecRules.filter((rule) => rule.selectors.some((selector) => selector.endsWith(" body")) && rule.declarations.has("background-image"));
  // A star is a gradient sized in px; a cloud is sized in rem.
  const stars = sky.flatMap((rule) => (rule.declarations.get("background-image") ?? "").match(/radial-gradient\(\d+(?:\.\d+)?px \d+(?:\.\d+)?px at [^,]+,/g) ?? []);
  assert.equal(stars.length, 18, `le stelle sono ${stars.length}`);
  for (const star of stars) {
    const placed = /at calc\(50% [+-] (\d+(?:\.\d+)?)rem\) \d+%,$/.exec(star);
    assert.ok(placed, `una stella non è misurata dal centro: ${star}`);
    assert.ok(Number(placed[1]) >= 37, `una stella sta nella colonna: ${star}`);
  }
});

// What runs past the column lands on the margins, where Parsec keeps its stars: a work-log
// message is the person's own text, and may hold a word with no space to break at. This reads the
// class on each element that shows one, not how it is drawn: a rule that undid it would pass.
check("dove è mostrato il messaggio di una voce del registro c'è la regola che lo fa andare a capo", () => {
  const shown: Array<[string, RegExp, number]> = [
    ["src/app/timeline/page.tsx", /<p className="([^"]*)">\s*\{log\.message\}/g, 1],
    ["src/app/tasks/[id]/page.tsx", /<p className="([^"]*)">\s*\{log\.message\}/g, 1],
    ["src/app/insights/page.tsx", /<span className="([^"]*)">\s*\{log\.message\}/g, 1],
    ["src/app/report/page.tsx", /className="([^"]*)"\s*>\s*\{highlight\}/g, 1],
    ["src/app/capture/page.tsx", /<p className="([^"]*)">\{failure\}/g, 1],
  ];
  for (const [page, pattern, expected] of shown) {
    const source = readFileSync(join(repoRoot, page), "utf8");
    const found = [...source.matchAll(pattern)];
    // Counted in these five files, in this form: a second bare one added here turns this red; one in
    // another file, or written inside other text, is not seen.
    const rendered = source.match(/>\s*\{(?:log\.message|highlight|failure)\}/g) ?? [];
    assert.equal(found.length, expected, `${page}: non trovo dove è mostrato il messaggio`);
    assert.equal(rendered.length, expected, `${page}: il messaggio è mostrato ${rendered.length} volte`);
    for (const match of found) {
      const classes = match[1].split(" ");
      // `anywhere`, not `break-word`: only the first counts when the block that holds it is sized.
      assert.ok(classes.includes("[overflow-wrap:anywhere]"), `${page}: ${match[1]}`);
      assert.ok(!classes.some((name) => name.startsWith("whitespace-nowrap") || name === "truncate"), `${page}: ${match[1]}`);
    }
  }
});

// The person's other words (a title, a tag, a description) take the break from the page: one rule
// on `body`, inherited. This reads that the rules are written, not the screen: a rule of the base
// sheet that undid it for a block, a class in a page that did, or the person's words put inside a
// fourth button or label, would all pass; so would a costume's `white-space: nowrap`.
check("la regola che manda a capo una parola senza spazi sta su body, le parole dell'app ne sono fuori, nessun costume la cambia", () => {
  const wraps = (selector: string) =>
    rules.filter((rule) => wholeSelectors(rule).includes(selector)).map((rule) => rule.declarations.get("overflow-wrap")).filter(Boolean);
  assert.deepEqual(wraps("body"), ["anywhere"]);
  // Without this a narrow column cuts «Elimina» or a table's heading in two rather than keep its width.
  assert.deepEqual(wraps(':where(.cs-label, button, [data-numeric], th)'), ["normal"]);
  // A figure in a verdict's sentence may be a tag.
  assert.deepEqual(wraps(':where([data-cs="verdict"]) [data-numeric]'), ["anywhere"]);
  // A costume that set `break-word` or `normal` on a block would take the break away from all it holds.
  for (const rule of costumeRules) {
    const value = rule.declarations.get("overflow-wrap");
    assert.ok(value === undefined || value === "anywhere", `${wholeSelectors(rule).join(", ")}: overflow-wrap: ${value}`);
    // Nor by another name, nor given back to the app's own words.
    assert.ok(!rule.declarations.has("word-wrap") && !rule.declarations.has("word-break"), wholeSelectors(rule).join(", "));
    if (value === "anywhere") {
      for (const selector of wholeSelectors(rule)) {
        assert.ok(!/\.cs-label|button|\[data-numeric\]|\bth\b/.test(lastCompound(selector)), `${selector}: una parola dell'app tornerebbe a spezzarsi`);
      }
    }
  }
  // The three places where a button or a label holds the person's words ask for the break themselves.
  const asked: Array<[string, RegExp]> = [
    ["src/app/tasks/[id]/page.tsx", /className="([^"]*)"\s*onClick=\{\(\) => handleStart\(reading\.nextStep\)\}/],
    ["src/app/insights/page.tsx", /className=\{`([^$`]*)\$\{\s*active \? "underline underline-offset-4" : ""\s*\}`\}\s*>\s*#\{row\.tag\}/],
    ["src/app/insights/page.tsx", /<span className="([^"]*)">\{focusResult\.label\}<\/span>/],
  ];
  for (const [page, pattern] of asked) {
    const classes = pattern.exec(readFileSync(join(repoRoot, page), "utf8"));
    assert.ok(classes?.[1].split(" ").includes("[overflow-wrap:anywhere]"), `${page}: ${pattern}`);
  }
  // A filter's menu is as wide as its longest tag unless it is told to stay in its row.
  for (const page of ["src/app/timeline/page.tsx", "src/app/report/page.tsx"]) {
    const classes = /const filterClasses =\s*"([^"]*)"/.exec(readFileSync(join(repoRoot, page), "utf8"));
    assert.ok(classes?.[1].split(" ").includes("max-w-full"), `${page}: ${classes?.[1]}`);
  }
});

// The number before a section's heading is decoration: an engine that knows the alternative-text
// syntax must not read it out, and one that does not must still draw it.
check("il numero di sezione di Parsec sta solo sugli h2, e dove si può non viene letto", () => {
  const numbered = parsecRules.filter((rule) => /counter\(/.test(rule.declarations.get("content") ?? ""));
  const selector = '[data-world="parsec"] [data-cs="section"] h2.cs-label:not(.sr-only)::before';
  assert.deepEqual([...new Set(numbered.flatMap((rule) => wholeSelectors(rule)))], [selector]);
  const plain = numbered.filter((rule) => rule.supports === "");
  const guarded = numbered.filter((rule) => rule.supports !== "");
  assert.equal(plain.length, 1, "manca la regola che disegna il numero ovunque");
  assert.doesNotMatch(plain[0].declarations.get("content") ?? "", /\/\s*""\s*$/, "fuori da @supports il numero ha già il testo alternativo");
  assert.equal(guarded.length, 1, "manca il blocco @supports");
  assert.match(guarded[0].supports, /^@supports \(content: "a" \/ "b"\)$/);
  assert.match(guarded[0].declarations.get("content") ?? "", /\/\s*""\s*$/, "dentro @supports manca il testo alternativo vuoto");
});

// `compact` marks a control drawn outside the shared components. Named `button` it would turn into
// a plate in Fucina: only the world that rounds reads it.
check("il gancio dei controlli scritti a mano lo legge solo Parsec", () => {
  const reading = rules.flatMap((rule) => wholeSelectors(rule)).filter((selector) => selector.includes('[data-cs="compact"]'));
  assert.ok(reading.length >= 2, `ho trovato solo ${reading.length} selettori del gancio`);
  assert.deepEqual(reading.filter((selector) => !selector.startsWith('[data-world="parsec"]')), []);
});

// A number before a date would read as data: a block headed by one is `day`, not a section, and keeps Fucina's tick.
check("una sezione intitolata da una data (un giorno della Timeline, il mese di Insights) non è numerata, e in Fucina tiene il suo segno", () => {
  const timeline = readFileSync(join(repoRoot, "src/app/timeline/page.tsx"), "utf8");
  assert.match(timeline, /data-cs="day"/);
  assert.doesNotMatch(timeline, /data-cs="section"/);
  // The calendar of Insights is headed by a month: numbered, it read «01 / DICEMBRE 2026».
  const insights = readFileSync(join(repoRoot, "src/app/insights/page.tsx"), "utf8");
  assert.match(insights, /<section data-cs="day"[^>]*aria-labelledby="titolo-calendario"/);
  const ticks = rules
    .filter((rule) => rule.media === "" && rule.declarations.has("clip-path"))
    .flatMap((rule) => wholeSelectors(rule))
    .filter((selector) => selector.startsWith('[data-world="fucina"]') && selector.endsWith(".cs-label:not(.sr-only)::before"));
  assert.equal(ticks.length, 1, `i segni di Fucina: ${ticks.join(" · ")}`);
  assert.match(ticks[0], /\[data-cs="section"\]/);
  assert.match(ticks[0], /\[data-cs="day"\]/);
  // Forced colours take the tick away with its room: from a day's heading too, by the same selector.
  const removed = rules
    .filter((rule) => /forced-colors/.test(rule.media) && rule.declarations.get("display") === "none")
    .flatMap((rule) => wholeSelectors(rule));
  assert.ok(removed.includes(ticks[0]), `in forced-colors il segno è tolto da: ${removed.join(" · ")}`);
});

// The orbits are in the markup wherever WorldOrnament is rendered, the sign-in wall included: shown
// anywhere but in their two places they would cross the form, or stand in its column.
check("le orbite di Parsec si mostrano solo accanto al verdetto di Oggi e sul muro d'accesso, da una certa larghezza", () => {
  const showing = rules.filter(
    (rule) => rule.declarations.has("display") && rule.declarations.get("display") !== "none" && rule.selectors.some((selector) => selector.includes('[data-ornament="orbit"]')),
  );
  const places = showing.flatMap((rule) => wholeSelectors(rule).map((selector) => `${rule.media} · ${selector}`)).sort();
  assert.deepEqual(places, [
    '@media (min-width: 68.75rem) · [data-world="parsec"] [data-cs="verdict"][data-size="large"] [data-ornament="orbit"]',
    '@media (min-width: 85rem) · [data-world="parsec"] [data-cs="auth"] [data-ornament="orbit"]',
  ]);
});

// A root that clips cannot be scrolled sideways, not even by the browser bringing the focus into
// view: below the width at which the orbits appear, a page widened by one long word must still scroll.
check("la radice dell'app taglia di lato solo dalla larghezza in cui un ornamento esce dalla finestra", () => {
  const clipping = rules.filter((rule) => /^(?:clip|hidden)$/.test(rule.declarations.get("overflow-x") ?? rule.declarations.get("overflow") ?? "") && rule.selectors.some((selector) => /\bbody > div$/.test(selector)));
  const places = clipping.flatMap((rule) => rule.selectors.map((selector) => `${rule.media} · ${selector} · ${rule.declarations.get("overflow-x")}`)).sort();
  assert.deepEqual(places, [
    '@media (min-width: 68.75rem) · [data-world="parsec"] body > div · clip',
    '@media (min-width: 75rem) · [data-world="erg"] body > div · clip',
  ]);
});

// A surface that re-maps `--ink` changes what selected text is drawn in, and not the field under it.
check("nella testata di Fucina il testo selezionato ha un fondo suo, su cui si legge", () => {
  const rule = rules.find((candidate) => candidate.selectors.includes('[data-world="fucina"] [data-cs="header"] ::selection'));
  assert.ok(rule, "manca la regola");
  const token = (property: string) => /^var\(--([\w-]+)\)$/.exec(rule.declarations.get(property) ?? "")?.[1] ?? "";
  for (const mode of MODES) {
    const ratio = contrastRatio(colorOf("fucina", mode, token("color")), colorOf("fucina", mode, token("background-color")));
    assert.ok(ratio >= 4.5, `${mode}: ${token("color")} su ${token("background-color")} è ${ratio.toFixed(2)}`);
  }
});

// A link is `ink` by default, and an inverted bar is `ink` too: in every world its words had the colour of their ground.
// The check goes with the running-session bar, the day that bar is removed.
check("un link sulla barra invertita prende il colore della barra, non quello dei link", () => {
  const shell = readFileSync(join(repoRoot, "src/components/AppShell.tsx"), "utf8");
  const bar = shell.slice(shell.indexOf('className="bg-inverse-ground'), shell.indexOf("// ─── Muro di autenticazione"));
  const links = [...bar.matchAll(/<Link\b[^>]*>/g)].map(([tag]) => tag);
  assert.ok(links.length >= 1, "non trovo il link della barra");
  assert.deepEqual(links.filter((tag) => !/\btext-(?:inherit|inverse-ink)\b/.test(tag)), []);
});

// ── Prima del primo disegno ──────────────────────────────────────────────────

type Boot = { stored?: Record<string, string>; osDark?: boolean; blocked?: boolean };

const boot = ({ stored = {}, osDark = false, blocked = false }: Boot) => {
  const root: Record<string, string> = {};
  const appended: Array<Record<string, string>> = [];
  const element = (attributes: Record<string, string>) => ({
    attributes,
    setAttribute: (name: string, value: string) => {
      attributes[name] = value;
    },
  });
  const matchMedia = () => ({ matches: osDark });
  runInNewContext(APPEARANCE_BOOTSTRAP, {
    window: { matchMedia },
    localStorage: {
      getItem: (key: string) => {
        if (blocked) throw new Error("dati dei siti bloccati");
        return stored[key] ?? null;
      },
    },
    document: {
      documentElement: element(root),
      createElement: () => element({}),
      head: { appendChild: (child: { attributes: Record<string, string> }) => appended.push(child.attributes) },
    },
  });
  return { root, appended };
};

const BOOTS: Array<{ name: string; given: Boot; mode: Mode; world?: WorldId }> = [
  { name: "scuro scelto → scuro", given: { stored: { "chronostep.theme": "dark" } }, mode: "dark" },
  { name: "niente di scelto e sistema scuro → scuro", given: { osDark: true }, mode: "dark" },
  { name: "niente di scelto e sistema chiaro → chiaro", given: {}, mode: "light" },
  { name: "chiaro scelto e sistema scuro → chiaro", given: { stored: { "chronostep.theme": "light" }, osDark: true }, mode: "light" },
  { name: "Erg scelto → Erg", given: { stored: { "chronostep.world": "erg" } }, mode: "light", world: "erg" },
  { name: "Erg scelto, in scuro → Erg", given: { stored: { "chronostep.world": "erg" }, osDark: true }, mode: "dark", world: "erg" },
  { name: "Fucina scelto → Fucina", given: { stored: { "chronostep.world": "fucina" } }, mode: "light", world: "fucina" },
  { name: "Parsec scelto, in scuro → Parsec", given: { stored: { "chronostep.world": "parsec" }, osDark: true }, mode: "dark", world: "parsec" },
  { name: "un tema sconosciuto → nessun attributo", given: { stored: { "chronostep.world": "nope" } }, mode: "light" },
  { name: "dati dei siti bloccati → chiaro, senza errori", given: { blocked: true }, mode: "light" },
];

for (const { name, given, mode, world } of BOOTS) {
  check(`all'avvio: ${name}`, () => {
    const { root, appended } = boot(given);
    assert.equal(root["data-theme"], mode);
    assert.equal(root["data-world"], world);
    assert.deepEqual(appended, [{ name: "theme-color", content: WORLD_META[world ?? "verdetto"].themeColor[mode] }]);
  });
}

// ── La scelta ────────────────────────────────────────────────────────────────

check("un tema che l'app non conosce è il tema di sempre", () => {
  for (const value of ["nope", null, undefined, 7, "", "toString"]) assert.equal(readWorld(value), "verdetto");
  assert.equal(readWorld("erg"), "erg");
  assert.equal(readWorld("fucina"), "fucina");
  assert.equal(readWorld("parsec"), "parsec");
});

check("letto l'account: vince il suo tema, e quello di un altro non resta", () => {
  const read = (saved: unknown, deviceOwner: string | null, onScreen: WorldId = "erg") =>
    worldAfterRead({ saved, onScreen, deviceOwner, uid: "alice" });
  assert.equal(read("verdetto", "alice"), "verdetto");
  assert.equal(read("erg", "bob", "verdetto"), "erg");
  assert.equal(read(undefined, "alice"), "erg");
  assert.equal(read(undefined, null), "erg");
  assert.equal(read(undefined, "bob"), "verdetto");
  assert.equal(read("nope", "alice"), "erg");
  assert.equal(read("nope", "bob"), "verdetto");
});

check("il tema del dispositivo e di chi è si leggono dallo stesso posto", () => {
  // Another tab has already given the device to bob, while this one still shows alice's Erg.
  const thisTab = { onScreen: "erg" as WorldId, deviceOwner: "alice" };
  const stored: Record<string, string> = { "chronostep.world.owner": "bob" };
  const device = readDeviceWorld((key) => stored[key] ?? null, thisTab);
  assert.deepEqual(device, { onScreen: "verdetto", deviceOwner: "bob" });
  assert.equal(worldAfterRead({ saved: undefined, ...device, uid: "bob" }), "verdetto");
  // With site data blocked the tab still knows whose world it shows.
  const blocked = readDeviceWorld(() => { throw new Error("SecurityError"); }, thisTab);
  assert.equal(worldAfterRead({ saved: undefined, ...blocked, uid: "bob" }), "verdetto");
});

check("dove sta il tema: si dice solo ciò che è vero", () => {
  const kept = (saved: unknown, onScreen: WorldId, canSave = true, saving = false) =>
    whereWorldIsKept({ saved, onScreen, canSave, saving });
  assert.equal(kept("erg", "erg"), "account");
  assert.equal(kept("verdetto", "erg", true, true), "saving");
  assert.equal(kept(undefined, "erg"), "device");
  assert.equal(kept(undefined, "verdetto"), "unchosen");
  assert.equal(kept(undefined, "erg", false), "demo");
  assert.equal(kept("erg", "verdetto"), "device");
  // Riletto mentre un salvataggio aspettava, poi rifiutato: non è «mai scelto».
  assert.equal(kept("", "verdetto"), "device");
});

// ── Un'etichetta non è una cifra ─────────────────────────────────────────────

const sources = (readdirSync(join(repoRoot, "src"), { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name.endsWith(".tsx"))
  .map((entry) => join(entry.parentPath, entry.name));

/** Every JSX opening tag of the app: where it is, whether it is marked as a figure, its classes. */
const elements = sources.flatMap((path) => {
  const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: Array<{ where: string; numeric: boolean; classes: string }> = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attribute = (name: string) =>
        node.attributes.properties.find(
          (property): property is ts.JsxAttribute => ts.isJsxAttribute(property) && property.name.getText() === name,
        );
      found.push({
        where: `${relative(repoRoot, path)}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`,
        numeric: attribute("data-numeric") !== undefined,
        classes: attribute("className")?.initializer?.getText() ?? "",
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
});

/** Every string and template of the sources: a class list may be a constant, outside any tag. */
const strings = sources.flatMap((path) => {
  const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: Array<{ where: string; text: string }> = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      found.push({
        where: `${relative(repoRoot, path)}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`,
        text: node.getText(),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
});

check("nessun colore dell'app è sfumato con la barra: su questi token non disegna niente", () => {
  const names = TOKENS.filter((token) => token !== "shadow-panel").join("|");
  const faded = new RegExp(`(?:^|[\\s"'\`:])[a-z-]+-(?:${names})/(?:\\d|\\[)`);
  assert.match('"bg-ink/40"', faded);
  assert.deepEqual(strings.filter(({ text }) => faded.test(text)).map(({ where }) => where), []);
});

check("il velo dietro le finestre scurisce la pagina e la lascia vedere", () => {
  for (const world of WORLDS) {
    for (const mode of MODES) {
      const value = blocks.get(`${world} ${mode}`)?.get("scrim") ?? "";
      const alpha = Number(/\/\s*([\d.]+)\)$/.exec(value)?.[1]);
      assert.ok(alpha >= 0.3 && alpha <= 0.8, `${world} ${mode}: --scrim è ${value}`);
      assert.ok(colorOf(world, mode, "scrim").l < colorOf(world, mode, "ground").l, `${world} ${mode}: schiarisce`);
    }
  }
});

check("nessuna etichetta in maiuscolo usa il carattere delle cifre", () => {
  assert.ok(strings.length > 100, "non ho letto i sorgenti");
  const wrong = [...strings, ...elements.map(({ where, classes }) => ({ where, text: classes }))].filter(
    ({ text }) => /\bfont-mono\b/.test(text) && /\buppercase\b/.test(text),
  );
  assert.deepEqual([...new Set(wrong.map(({ where }) => where))], []);
});

check("i bottoni prendono il carattere delle etichette", () => {
  const controls = readFileSync(join(repoRoot, "src/components/controls.tsx"), "utf8");
  const button = controls.slice(controls.indexOf("export const Button"), controls.indexOf("// ─── Status"));
  assert.match(button, /className=\{`[^`]*\bcs-control\b/);
  assert.doesNotMatch(button, /\bfont-mono\b/);
});

check("ogni cifra segnata come tale ha il carattere delle cifre", () => {
  const figures = elements.filter(({ numeric }) => numeric);
  assert.ok(figures.length > 20, `ho trovato solo ${figures.length} cifre`);
  assert.deepEqual(figures.filter(({ classes }) => !/\bfont-mono\b/.test(classes)).map(({ where }) => where), []);
});

const failed = results.filter((result) => !result.ok);
console.log("");
for (const result of results) {
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`\n  ${results.length - failed.length}/${results.length} verifiche superate\n`);
process.exit(failed.length > 0 ? 1 : 0);
