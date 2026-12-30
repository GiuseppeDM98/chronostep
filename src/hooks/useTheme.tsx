/**
 * The appearance: the mode (light, dark, or the system's) and the world.
 *
 * Mode has three states, not two: "system" is the default and is not a synonym for light. What is
 * on screen is always stamped on <html> as `data-theme`, already resolved to light or dark, so the
 * stylesheet never has to ask the OS itself; choosing "system" removes only the stored preference.
 *
 * The world is stamped as `data-world`, and the default world stamps nothing. It belongs to an
 * account (src/hooks/useSettings.tsx saves it there); the device keeps a copy, with the uid it
 * belongs to, so that a reload does not wait for the server to know its colours.
 *
 * The pre-paint stamp happens in a blocking script in the root layout (`APPEARANCE_BOOTSTRAP`),
 * not here: an effect runs after first paint, which is a full-page flash on every load. For the
 * same reason nothing here stamps at mount: the first render assumes the default, like the
 * server's markup, while <html> already carries the right attributes.
 */
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_WORLD,
  MODE_STORAGE_KEY,
  WORLD_META,
  WORLD_OWNER_STORAGE_KEY,
  WORLD_STORAGE_KEY,
  readDeviceWorld,
  readWorld,
  type DeviceWorld,
  type WorldId,
} from "../lib/worlds";

export type ThemePreference = "system" | "light" | "dark";

type ThemeContextValue = {
  preference: ThemePreference;
  /** What is actually on screen right now, with "system" already resolved. */
  resolved: "light" | "dark";
  setPreference: (next: ThemePreference) => void;
  world: WorldId;
  /** Puts a world on screen and on the device. `owner` is the uid of the account it belongs to. */
  setWorld: (next: WorldId, owner: string) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const readStoredPreference = (): ThemePreference => {
  try {
    const stored = localStorage.getItem(MODE_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Site data blocked. The OS preference still applies; only the override is lost.
  }
  return "system";
};

// Whose world this tab shows: the answer of last resort, for a browser with site data blocked.
let ownerInThisTab: string | null = null;

export const currentDeviceWorld = (): DeviceWorld =>
  readDeviceWorld((key) => localStorage.getItem(key), {
    onScreen: readWorld(document.documentElement.getAttribute("data-world")),
    deviceOwner: ownerInThisTab,
  });

const systemPrefersDark = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-color-scheme: dark)").matches === true;

/** Gives the browser's own chrome the ground of what is on screen, read back off <html>. */
const stampThemeColor = () => {
  const root = document.documentElement;
  const mode = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", WORLD_META[readWorld(root.getAttribute("data-world"))].themeColor[mode]);
};

const stampMode = (mode: "light" | "dark") => {
  document.documentElement.setAttribute("data-theme", mode);
  stampThemeColor();
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  // All start at the server-rendered assumption so the first client render matches the markup;
  // the effect below corrects them immediately after mount.
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [systemDark, setSystemDark] = useState(false);
  const [world, setWorldState] = useState<WorldId>(DEFAULT_WORLD);
  // The listener below is installed once and has to know the preference of the moment it fires.
  const preferenceNow = useRef<ThemePreference>("system");

  useEffect(() => {
    preferenceNow.current = readStoredPreference();
    setPreferenceState(preferenceNow.current);
    setSystemDark(systemPrefersDark());
    setWorldState(readWorld(document.documentElement.getAttribute("data-world")));

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
      if (preferenceNow.current === "system") stampMode(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    preferenceNow.current = next;
    setPreferenceState(next);
    try {
      if (next === "system") localStorage.removeItem(MODE_STORAGE_KEY);
      else localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // The choice still applies to this session.
    }
    if (next === "system") stampMode(systemPrefersDark() ? "dark" : "light");
    else stampMode(next);
  }, []);

  const setWorld = useCallback((next: WorldId, owner: string) => {
    setWorldState(next);
    ownerInThisTab = owner;
    try {
      // The owner first: a world stored without its owner would pass for nobody's.
      localStorage.setItem(WORLD_OWNER_STORAGE_KEY, owner);
      if (next === DEFAULT_WORLD) localStorage.removeItem(WORLD_STORAGE_KEY);
      else localStorage.setItem(WORLD_STORAGE_KEY, next);
    } catch {
      // The choice still applies, until the account is read again.
    }
    if (next === DEFAULT_WORLD) document.documentElement.removeAttribute("data-world");
    else document.documentElement.setAttribute("data-world", next);
    stampThemeColor();
  }, []);

  const resolved: "light" | "dark" =
    preference === "system" ? (systemDark ? "dark" : "light") : preference;

  const value = useMemo(
    () => ({ preference, resolved, setPreference, world, setWorld }),
    [preference, resolved, setPreference, world, setWorld],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }
  return context;
};
