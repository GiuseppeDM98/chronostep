/**
 * What the account has chosen about the app itself: one document, `userSettings/<uid>`.
 *
 * This provider sits above `AccountBoundary` and outlives a sign-out, so it answers for the
 * account itself: what it hands out is kept with the uid it was read for.
 *
 * The account wins over the device, and it does so at one moment only: when a read ends. No effect
 * compares the saved world with the one on screen, because between a choice and its save the two
 * differ, and such an effect would undo the choice.
 *
 * WARNING: these writes do not go through the task store, so its `ensureCanWrite` does not cover
 * them. They check `canSave` themselves and, for the demo account, resolve without writing: that
 * account may choose, and its choice stays on the device.
 */
"use client";

import { arrayUnion, doc, getDocFromServer, getFirestore, setDoc } from "firebase/firestore";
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
import { belongsTo } from "../lib/aiAccess";
import { isDemoAccount } from "../lib/demoAccount";
import { firebaseApp } from "../lib/firebaseClient";
import type { UserSettings } from "../lib/types";
import { worldAfterRead } from "../lib/worlds";
import { useAuth } from "./useAuth";
import { currentDeviceWorld, useTheme } from "./useTheme";

export type SettingsPatch = Partial<Omit<UserSettings, "userId" | "updatedAt">>;
export type SettingsList = "vocabulary" | "mutedTerms";

export type SettingsStore = {
  /** Empty until the account's document has been read; empty also when it does not exist. */
  settings: Partial<UserSettings>;
  isLoaded: boolean;
  /** Set when the document could not be read. The settings page shows it, and the pages that print hours say what they stand on. */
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

type Held = {
  uid: string | null;
  settings: Partial<UserSettings>;
  isLoaded: boolean;
  loadError: string | null;
};

/**
 * A world no app knows, for «there may be one and it was not seen». Not `undefined`, which says
 * that the account has never chosen: a refused save would then read as a choice never made.
 */
const WORLD_NOT_KNOWN = "";

const EMPTY: Held = { uid: null, settings: {}, isLoaded: false, loadError: null };

const SettingsContext = createContext<SettingsStore | null>(null);

const db = getFirestore(firebaseApp);

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { setWorld } = useTheme();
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
        const settings = { ...found.data() } as Partial<UserSettings>;
        // Even a read that asks the server carries this tab's own write still waiting. Until the
        // server has taken it, the world in it is not the account's: `write` adds it when it is.
        if (saves.waiting > 0) settings.world = WORLD_NOT_KNOWN;
        setHeld({ uid, settings, isLoaded: true, loadError: null });
        if (saves.waiting > 0 || saves.started !== startedBefore) return;
        setWorld(worldAfterRead({ saved: settings.world, ...currentDeviceWorld(), uid }), uid);
      },
      () => {
        if (active) {
          setHeld({ ...EMPTY, uid, loadError: "Le impostazioni non sono arrivate dal server." });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, setWorld, uid]);

  const write = useCallback(
    async (
      fields: Record<string, unknown>,
      take: (now: Partial<UserSettings>) => Partial<UserSettings>,
    ) => {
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
        await setDoc(
          doc(db, "userSettings", uid),
          { userId: uid, ...fields, updatedAt },
          { merge: true },
        );
      } catch {
        // The SDK's own words are in English and name permissions, not what happened to the choice.
        throw new Error("Il salvataggio sul tuo account non è riuscito.");
      } finally {
        if (isWorld) saves.waiting -= 1;
      }
      setHeld((now) =>
        now.uid === uid
          ? { ...now, settings: { ...now.settings, ...take(now.settings), updatedAt } }
          : now,
      );
    },
    [canSave, uid],
  );

  const save = useCallback((patch: SettingsPatch) => write(patch, () => patch), [write]);

  const addToList = useCallback(
    (field: SettingsList, entry: unknown) =>
      write({ [field]: arrayUnion(entry) }, (now) => {
        const list = (now as Record<string, unknown>)[field];
        return {
          [field]: [...(Array.isArray(list) ? list : []), entry],
        } as Partial<UserSettings>;
      }),
    [write],
  );

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  // For one render after a sign-in `held` still belongs to the account before.
  const mine = belongsTo(held.uid, uid) ? held : EMPTY;

  const value = useMemo<SettingsStore>(
    () => ({
      settings: mine.settings,
      isLoaded: mine.isLoaded,
      loadError: mine.loadError,
      canSave,
      save,
      addToList,
      retry,
    }),
    [addToList, canSave, mine, retry, save],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider.");
  }
  return context;
};
