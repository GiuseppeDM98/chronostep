/**
 * The worlds a person can choose between, and the script that stamps the choice before paint.
 *
 * Two independent choices meet on <html>: the MODE (`data-theme`, light or dark, kept per device)
 * and the WORLD (`data-world`, kept on the account). The default world stamps nothing, so markup
 * with no choice in it is the markup the app always had.
 */
export const WORLDS = ["verdetto", "erg", "fucina", "parsec"] as const;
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
    description: "Deserto di giorno, notte blu, lettere scolpite",
    themeColor: { light: "#e6d7bd", dark: "#080e1a" },
  },
  fucina: {
    name: "Fucina",
    description: "Corazza rossa e oro, metallo, uno strumento",
    themeColor: { light: "#e4e6e9", dark: "#0a0f13" },
  },
  parsec: {
    name: "Parsec",
    description: "Campo profondo: stelle, orbite, un orizzonte",
    themeColor: { light: "#edf0f6", dark: "#060714" },
  },
};

export const isWorldId = (value: unknown): value is WorldId =>
  typeof value === "string" && (WORLDS as readonly string[]).includes(value);

/** A stored or received value, read without trusting it. Anything unknown is the default. */
export const readWorld = (value: unknown): WorldId => (isWorldId(value) ? value : DEFAULT_WORLD);

export type DeviceWorld = { onScreen: WorldId; deviceOwner: string | null };

/**
 * The world the device holds and whose it is, always from one place.
 *
 * Every tab shares the storage, and each has its own screen: the world of this tab beside the owner
 * another tab has just written would hand one account's world to the next. The tab answers only
 * where the storage cannot be read.
 */
export const readDeviceWorld = (
  read: (key: string) => string | null,
  thisTab: DeviceWorld,
): DeviceWorld => {
  try {
    return {
      onScreen: readWorld(read(WORLD_STORAGE_KEY)),
      deviceOwner: read(WORLD_OWNER_STORAGE_KEY) || null,
    };
  } catch {
    return thisTab;
  }
};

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
